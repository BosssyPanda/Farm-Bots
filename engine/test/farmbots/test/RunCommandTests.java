package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.cli.EngineCommand;
import farmbots.cli.JvmStart;
import farmbots.cli.MiniJson;
import farmbots.cli.RunCommand;
import farmbots.core.Clock;
import farmbots.core.EnvelopeSink;
import farmbots.core.Halter;
import farmbots.verify.AllowList;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.UnaryOperator;

/** RunCommand in-process: request, compile, run, one envelope; the watchdog path with a test halter. */
final class RunCommandTests {
    private static final long PRODUCTION_DEADLINE_MILLIS = 6_000;
    private static final long PRODUCTION_GRACE_MILLIS = 250;

    private RunCommandTests() {
    }

    /** One RunCommand execution: its exit code, what reached the fake stdout and stderr, and the halts. */
    record Result(int code, String stdout, String stderr, List<Integer> halts, boolean streamsStayCaptured) {
        Map<?, ?> envelope() throws MiniJson.ParseException {
            check(stdout.endsWith("\n") && stdout.indexOf('\n') == stdout.length() - 1, "one envelope line: " + stdout);
            return (Map<?, ?>) MiniJson.parse(stdout);
        }
    }

    static String request(String wrapper, String filesJson) {
        return "{\"v\":2,\"runId\":\"run-1\",\"mode\":\"run\",\"objectiveId\":\"free-plot\",\"wrapper\":\"" + wrapper
                + "\",\"files\":" + filesJson + ",\"save\":null}";
    }

    static String body(String body) {
        return request("strategy-body", "[{\"name\":\"Strategy.java\",\"content\":" + farmbots.core.JsonOut.quote(body) + "}]");
    }

    /** A JVM that started just now, so the deadline counts from the test's call. */
    static final JvmStart STARTED_NOW = () -> 0L;

    static Result run(String requestJson, long deadlineMillis, long graceMillis) throws Exception {
        return run(requestJson, Clock.SYSTEM, STARTED_NOW, out -> out, deadlineMillis, graceMillis);
    }

    static Result run(String requestJson, Clock clock, JvmStart start, UnaryOperator<OutputStream> fd1, long deadlineMillis,
            long graceMillis) throws Exception {
        return run(requestJson, clock, start, fd1, deadlineMillis, graceMillis, RunCommand.RUN_GATE);
    }

    static Result run(String requestJson, Clock clock, JvmStart start, UnaryOperator<OutputStream> fd1, long deadlineMillis,
            long graceMillis, Gate gate) throws Exception {
        Path file = Files.createTempFile("farmbots-run-", ".json");
        try {
            Files.writeString(file, requestJson, StandardCharsets.UTF_8);
            return runWith(file.toString(), clock, start, fd1, deadlineMillis, graceMillis, gate);
        } finally {
            Files.deleteIfExists(file);
        }
    }

    static Result runPath(String path, long deadlineMillis, long graceMillis) {
        return runWith(path, Clock.SYSTEM, STARTED_NOW, out -> out, deadlineMillis, graceMillis);
    }

    /** fd1 wraps the buffer that collects what the engine writes to fd 1. */
    static Result runWith(String path, Clock clock, JvmStart start, UnaryOperator<OutputStream> fd1, long deadlineMillis,
            long graceMillis) {
        return runWith(path, clock, start, fd1, deadlineMillis, graceMillis, RunCommand.RUN_GATE);
    }

    static Result runWith(String path, Clock clock, JvmStart start, UnaryOperator<OutputStream> fd1, long deadlineMillis,
            long graceMillis, Gate gate) {
        return execute(path, fd1, (sink, errors, halter) -> new RunCommand(clock, start, sink, errors, halter, deadlineMillis, graceMillis, gate));
    }

    /** Builds an engine command around the test's fake fd 1 (sink), stderr and halter. */
    @FunctionalInterface
    interface CommandMaker {
        EngineCommand make(EnvelopeSink sink, PrintStream errors, Halter halter);
    }

    /** Executes the command on the request at path, then gives the test JVM its streams, locale and time zone back. */
    static Result execute(String path, UnaryOperator<OutputStream> fd1, CommandMaker maker) {
        ByteArrayOutputStream stdout = new ByteArrayOutputStream();
        ByteArrayOutputStream stderr = new ByteArrayOutputStream();
        List<Integer> halts = new ArrayList<>();
        Halter halter = status -> {
            synchronized (halts) {
                halts.add(status);
            }
        };
        PrintStream errors = new PrintStream(stderr, true, StandardCharsets.UTF_8);
        EngineCommand command = maker.make(new EnvelopeSink(fd1.apply(stdout), errors), errors, halter);
        PrintStream savedOut = System.out;
        PrintStream savedErr = System.err;
        Locale savedLocale = Locale.getDefault();
        Locale savedDisplay = Locale.getDefault(Locale.Category.DISPLAY);
        Locale savedFormat = Locale.getDefault(Locale.Category.FORMAT);
        TimeZone savedZone = TimeZone.getDefault();
        int code;
        boolean captured;
        try {
            code = command.execute(path);
            captured = System.out != savedOut && System.err == System.out;
        } finally {
            // A real run never gives the streams back (late player output must not reach fd 1), and it pins
            // the locale and time zone for good; the test JVM gets all of them back.
            System.setOut(savedOut);
            System.setErr(savedErr);
            Locale.setDefault(savedLocale);
            Locale.setDefault(Locale.Category.DISPLAY, savedDisplay);
            Locale.setDefault(Locale.Category.FORMAT, savedFormat);
            TimeZone.setDefault(savedZone);
        }
        synchronized (halts) {
            return new Result(code, stdout.toString(StandardCharsets.UTF_8), stderr.toString(StandardCharsets.UTF_8), List.copyOf(halts), captured);
        }
    }

    static Result run(String requestJson) throws Exception {
        return run(requestJson, PRODUCTION_DEADLINE_MILLIS, PRODUCTION_GRACE_MILLIS);
    }

    /**
     * A clock the test sets by hand. The engine's main thread reads it once to anchor the deadline and
     * again only to stamp its own envelope after the run; that second read signals mainDone and then
     * blocks until the watchdog has begun writing, so the main thread loses the race deterministically.
     */
    static final class GatedClock implements Clock {
        final AtomicLong now = new AtomicLong();
        final AtomicInteger mainReads = new AtomicInteger();
        final CountDownLatch mainDone = new CountDownLatch(1);
        final CountDownLatch watchdogWriting = new CountDownLatch(1);

        @Override
        public long nanoTime() {
            if (!Thread.currentThread().getName().equals("farmbots-watchdog") && mainReads.incrementAndGet() > 1) {
                mainDone.countDown();
                try {
                    check(watchdogWriting.await(30, TimeUnit.SECONDS), "the watchdog began writing");
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            }
            return now.get();
        }
    }

    /** fd 1 whose first write blocks 2.5 s (a slow pipe), announcing on writing when it starts. */
    static OutputStream slowFirstWrite(OutputStream target, CountDownLatch writing) {
        return new OutputStream() {
            private boolean slowed;

            @Override
            public void write(int b) throws IOException {
                target.write(b);
            }

            @Override
            public void write(byte[] bytes, int offset, int length) throws IOException {
                if (!slowed) {
                    slowed = true;
                    writing.countDown();
                    try {
                        Thread.sleep(2_500);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                }
                target.write(bytes, offset, length);
            }
        };
    }

    static final String UNREADABLE = "(its message could not be read)";
    /** The one stderr line run mode writes just before player code starts (A4), so a runner can tell exit 3 at compile time from exit 3 at run time. */
    static final String MARKER_LINE = "farmbots-marker: player code starts\n";
    /** An exception class that overrides getStackTrace() to throw. */
    static final String HIDDEN = "public class Hidden extends RuntimeException {\n    public Hidden() {\n        super(\"hidden\");\n    }\n\n"
            + "    public StackTraceElement[] getStackTrace() {\n        throw new IllegalStateException();\n    }\n}\n";
    /** A Strategy that moves once and then throws EXCEPTION on line 4. */
    static final String STRATEGY_THROWING = "public class Strategy {\n    public void run(Drone drone, Farm farm) {\n        drone.moveEast();\n"
            + "        throw EXCEPTION;\n    }\n}\n";

    /** A wrapper-none request: Strategy.java plus one more class. */
    static String files(String strategy, String className, String classSource) {
        return request("none", "[{\"name\":\"Strategy.java\",\"content\":" + farmbots.core.JsonOut.quote(strategy) + "},{\"name\":\""
                + className + ".java\",\"content\":" + farmbots.core.JsonOut.quote(classSource) + "}]");
    }

    static Map<?, ?> runtimeErrorOf(String strategy, String className, String classSource) throws Exception {
        return runtimeErrorOf(strategy, className, classSource, RunCommand.RUN_GATE);
    }

    static Map<?, ?> runtimeErrorOf(String strategy, String className, String classSource, Gate gate) throws Exception {
        Map<?, ?> envelope = run(files(strategy, className, classSource), Clock.SYSTEM, STARTED_NOW, out -> out, PRODUCTION_DEADLINE_MILLIS,
                PRODUCTION_GRACE_MILLIS, gate).envelope();
        equal("runtime_error", envelope.get("status"), "status");
        return (Map<?, ?>) at(envelope, "run", "runtimeError");
    }

    static Object at(Object node, Object... path) {
        Object current = node;
        for (Object step : path) {
            current = step instanceof Integer ? ((List<?>) current).get((Integer) step) : ((Map<?, ?>) current).get(step);
        }
        return current;
    }

    static List<Object> kinds(Map<?, ?> envelope) {
        List<Object> kinds = new ArrayList<>();
        for (Object frame : (List<?>) at(envelope, "run", "frames")) {
            kinds.add(((Map<?, ?>) frame).get("a"));
        }
        return kinds;
    }

    static void register(TestKit kit) {
        kit.test("run command: the Gate comes from the request's objective (deferred (c)): ArrayList passes only where it is unlocked", () -> {
            Map<String, FeatureSet.Unlock> registry = Map.of("java.arraylist", new FeatureSet.Unlock("count-stalls", "Count Stalls", "Market Town"));
            Gate unlocked = Gates.unlocking(registry, Set.of("java.arraylist"));
            Gate locked = Gates.unlocking(registry, Set.of());
            java.util.function.Function<String, Gate> gates = id -> id.equals("count-stalls") ? unlocked : locked;
            String program = body("ArrayList<Integer> seen = new ArrayList<Integer>();\nseen.add(drone.x());\n");
            for (String objective : List.of("count-stalls", "free-plot")) {
                Path file = Files.createTempFile("farmbots-run-", ".json");
                try {
                    Files.writeString(file, program.replace("\"objectiveId\":\"free-plot\"", "\"objectiveId\":\"" + objective + "\""), StandardCharsets.UTF_8);
                    Result result = execute(file.toString(), out -> out, (sink, errors, halter) -> new RunCommand(Clock.SYSTEM, STARTED_NOW, sink, errors, halter,
                            PRODUCTION_DEADLINE_MILLIS, PRODUCTION_GRACE_MILLIS, gates));
                    equal(objective.equals("count-stalls") ? "ok" : "gate_error", result.envelope().get("status"), objective);
                } finally {
                    Files.deleteIfExists(file);
                }
            }
        });

        kit.test("run command: a strategy body runs into one ok envelope; player output stays inside it, even after the run", () -> {
            Result result = run(body("System.out.println(\"hello\");\nSystem.err.println(\"note\");\ndrone.moveEast();\n"));
            check(result.streamsStayCaptured(), "System.out and System.err stay on the capture after the run");
            equal(0, result.code(), "exit code");
            equal(MARKER_LINE, result.stderr(), "stderr: only the marker line, written before player code started");
            equal(List.of(), result.halts(), "halts");
            Map<?, ?> envelope = result.envelope();
            equal(List.of("v", "runId", "objectiveId", "status", "diagnostics", "run", "verdict", "meta"), List.copyOf(envelope.keySet()), "keys");
            equal("ok", envelope.get("status"), "status");
            equal("run-1", envelope.get("runId"), "runId");
            equal("hello\nnote\n", at(envelope, "run", "stdout"), "captured output");
            equal(List.of("move", "end"), kinds(envelope), "frames");
            check(((String) at(envelope, "meta", "engineHash")).matches("[0-9a-f]{16}"), "engine hash");
        });

        kit.test("run command: a free-plot run's run part starts with the free plot's start keyframe (M1 step 6)", () -> {
            Result result = run(body("drone.moveEast();\n"));
            check(result.stdout().contains("\"run\":{\"start\":{\"width\":12,\"height\":8,\"x\":0,\"y\":0,\"d\":{},\"shelf\":null,\"ledger\":null},\"frames\":["),
                    "start keyframe first: " + result.stdout());
            Map<?, ?> envelope = result.envelope();
            Map<?, ?> end = (Map<?, ?>) at(envelope, "run", "frames", 1);
            equal(List.of("t", "a", "x", "y", "d", "w", "shelf"), List.copyOf(end.keySet()), "end frame keys: shelf last");
            check(end.containsKey("shelf") && end.get("shelf") == null, "no shelf on the free plot");
        });

        kit.test("run command: a 70,000-character watch name built at runtime keeps every frame within the envelope cap", () -> {
            String program = "StringBuilder sb = new StringBuilder();\nfor (int i = 0; i < 70000; i++) {\n    sb.append('n');\n}\n"
                    + "String name = sb.toString();\nfor (int i = 0; i < 100; i++) {\n    drone.watch(name, i);\n    drone.scan();\n}\n";
            Result result = run(body(program));
            check(result.stdout().getBytes(StandardCharsets.UTF_8).length - 1 <= farmbots.core.Limits.MAX_ENVELOPE_BYTES, "envelope size");
            Map<?, ?> envelope = result.envelope();
            equal("ok", envelope.get("status"), "status");
            equal(false, at(envelope, "run", "framesTruncated"), "frames truncated");
            equal(101, ((List<?>) at(envelope, "run", "frames")).size(), "frames");
            Map<?, ?> end = (Map<?, ?>) at(envelope, "run", "frames", 100, "w");
            equal(1, end.size(), "watches");
            String name = (String) end.keySet().iterator().next();
            equal(farmbots.core.Limits.MAX_WATCH_NAME_CHARS, name.codePointCount(0, name.length()), "name length");
        });

        kit.test("run command: a slow start does not refuse the right answer: a JVM up for 10 s (past the 6 s deadline) still runs the program, its clock starts at the marker", () -> {
            Result result = run(body("drone.moveEast();\n"), Clock.SYSTEM, () -> 10_000L, out -> out, PRODUCTION_DEADLINE_MILLIS,
                    PRODUCTION_GRACE_MILLIS);
            equal(0, result.code(), "exit code");
            Map<?, ?> envelope = result.envelope();
            equal("ok", envelope.get("status"), "status: " + result.stdout());
            equal(List.of(), result.halts(), "no watchdog write or halt: 10 s is past deadline + grace (6.25 s), yet nothing struck before the marker");
            equal(List.of("move", "end"), kinds(envelope), "frames");
            long elapsed = (Long) at(envelope, "meta", "elapsedMs");
            check(elapsed >= 10_000, "elapsedMs still counts from the JVM start: " + elapsed);
        });

        kit.test("run command: an endless loop after a slow start still ends as time_limit, a player window after the marker", () -> {
            long started = System.nanoTime();
            Result result = run(body("while (true) {\n    drone.x();\n}\n"), Clock.SYSTEM, () -> 10_000L, out -> out, 300, 5_000);
            long millis = (System.nanoTime() - started) / 1_000_000;
            equal(0, result.code(), "exit code");
            equal("time_limit", result.envelope().get("status"), "status");
            check(millis < 5_000, "ended at the player window, not the grace: " + millis + " ms");
        });

        kit.test("run command: when the watchdog wins with a slow write, the late main thread waits for it: exit 0, one complete time_limit envelope", () -> {
            GatedClock clock = new GatedClock();
            AtomicReference<Result> result = new AtomicReference<>();
            AtomicReference<Exception> failure = new AtomicReference<>();
            String program = "drone.moveEast();\nwhile (true) {\n    drone.x();\n}\n";
            Thread runner = new Thread(() -> {
                try {
                    result.set(run(body(program), clock, STARTED_NOW, out -> slowFirstWrite(out, clock.watchdogWriting), 200, 100));
                } catch (Exception e) {
                    failure.set(e);
                }
            }, "run-command-test");
            runner.start();
            check(clock.mainDone.await(60, TimeUnit.SECONDS), "the run ended on the step limit");
            clock.now.set(1_000_000_000L);
            runner.join(60_000);
            check(!runner.isAlive(), "execute returned");
            if (failure.get() != null) {
                throw failure.get();
            }
            equal(0, result.get().code(), "exit code");
            equal(List.of(0), result.get().halts(), "the watchdog halted with 0");
            equal("time_limit", result.get().envelope().get("status"), "status");
        });

        kit.test("run command: Main's anchor is the JVM's own uptime: positive, and it advances with real time", () -> {
            long first = JvmStart.RUNTIME.uptimeMillis();
            Thread.sleep(25);
            long second = JvmStart.RUNTIME.uptimeMillis();
            check(first > 0, "uptime is positive: " + first);
            check(second - first >= 20, "uptime advanced over a 25 ms sleep: " + (second - first));
        });

        kit.test("run command: a request error is infra_error with exit 2 and one stderr line", () -> {
            Result result = runPath(Path.of("build", "no-such-request.json").toString(), PRODUCTION_DEADLINE_MILLIS, PRODUCTION_GRACE_MILLIS);
            equal(2, result.code(), "exit code");
            Map<?, ?> envelope = result.envelope();
            equal("infra_error", envelope.get("status"), "status");
            equal(null, envelope.get("runId"), "runId");
            equal(null, envelope.get("run"), "run");
            equal("infra-request", at(envelope, "diagnostics", 0, "code"), "code");
            check(result.stderr().startsWith("farmbots: ") && result.stderr().indexOf('\n') == result.stderr().length() - 1,
                    "one stderr line: " + result.stderr());
        });

        kit.test("run command: a compile error is compile_error with no run", () -> {
            Map<?, ?> envelope = run(body("farm.setSignal(1);\n")).envelope();
            equal("compile_error", envelope.get("status"), "status");
            equal(null, envelope.get("run"), "run");
            equal(1L, at(envelope, "diagnostics", 0, "line"), "line");
            equal("Strategy.java", at(envelope, "diagnostics", 0, "file"), "file");
        });

        kit.test("run command: a compiler crash is a plain compile_error; the crash itself goes to one stderr line, with no marker", () -> {
            Result result = run(body("int x = " + "(".repeat(20_000) + "1" + ")".repeat(20_000) + ";\n"));
            equal(0, result.code(), "exit code");
            Map<?, ?> envelope = result.envelope();
            equal("compile_error", envelope.get("status"), "status");
            equal(null, envelope.get("run"), "run");
            equal("compiler.crash", at(envelope, "diagnostics", 0, "code"), "code");
            check(!String.valueOf(at(envelope, "diagnostics", 0, "message")).contains("Error"), "a plain sentence for the player");
            check(result.stderr().startsWith("farmbots: the compiler crashed: ") && result.stderr().contains("StackOverflowError")
                    && result.stderr().indexOf('\n') == result.stderr().length() - 1, "one stderr line for developers, no marker: " + result.stderr());
        });

        kit.test("run command: a Gate denial is gate_error with no run, on the editor's line and column", () -> {
            Result result = run(body("drone.moveEast();\nSystem.exit(0);\n"));
            equal(0, result.code(), "exit code");
            equal("", result.stderr(), "stderr: no marker, since no player code ran");
            Map<?, ?> envelope = result.envelope();
            equal("gate_error", envelope.get("status"), "status");
            equal(null, envelope.get("run"), "run");
            equal("not-allowed", at(envelope, "diagnostics", 0, "code"), "code");
            equal("Strategy.java", at(envelope, "diagnostics", 0, "file"), "file");
            equal(List.of(2L, 1L), List.of(at(envelope, "diagnostics", 0, "line"), at(envelope, "diagnostics", 0, "col")), "position");
        });

        kit.test("run command: the run-mode Gate has no feature registry yet, so feature-gated Java is locked", () -> {
            Map<?, ?> envelope = run(body("java.util.ArrayList<Integer> rows = new java.util.ArrayList<Integer>();\n")).envelope();
            equal("gate_error", envelope.get("status"), "status");
            equal("feature-locked", at(envelope, "diagnostics", 0, "code"), "code");
            equal("java.arraylist", at(envelope, "diagnostics", 0, "feature"), "feature");
            check(!((Map<?, ?>) at(envelope, "diagnostics", 0)).containsKey("unlockedBy"), "no unlocking objective without a registry");
        });

        kit.test("run command: the standard Gate denies naming StackTraceElement", () -> {
            Map<?, ?> envelope = run(files(STRATEGY_THROWING.replace("EXCEPTION", "new Hidden()"), "Hidden", HIDDEN)).envelope();
            equal("gate_error", envelope.get("status"), "status");
            equal("Hidden.java", at(envelope, "diagnostics", 0, "file"), "file");
            check(((String) at(envelope, "diagnostics", 0, "message")).contains("java.lang.StackTraceElement"), "names the type");
        });

        kit.test("run command: files without a usable Strategy are compile_error entry-point", () -> {
            Map<?, ?> envelope = run(request("none", "[{\"name\":\"Helper.java\",\"content\":\"public class Helper {\\n}\\n\"}]")).envelope();
            equal("compile_error", envelope.get("status"), "status");
            equal("entry-point", at(envelope, "diagnostics", 0, "code"), "code");
        });

        kit.test("run command: an exception whose getMessage() throws is a runtime_error with a neutral message", () -> {
            Map<?, ?> error = runtimeErrorOf(STRATEGY_THROWING.replace("EXCEPTION", "new Odd()"), "Odd",
                    "public class Odd extends RuntimeException {\n    public String getMessage() {\n        throw new IllegalStateException();\n    }\n}\n");
            equal(Map.of("type", "Odd", "message", UNREADABLE, "file", "Strategy.java", "line", 4L), error, "runtime error");
        });

        kit.test("run command: a getMessage() that recurses into StackOverflowError is a runtime_error with a neutral message", () -> {
            Map<?, ?> error = runtimeErrorOf(STRATEGY_THROWING.replace("EXCEPTION", "new Deep()"), "Deep",
                    "public class Deep extends RuntimeException {\n    public String getMessage() {\n        return getMessage() + \"!\";\n    }\n}\n");
            equal(Map.of("type", "Deep", "message", UNREADABLE, "file", "Strategy.java", "line", 4L), error, "runtime error");
        });

        kit.test("run command: a getMessage() that calls the drone adds no frames or ticks (the run is sealed first)", () -> {
            String strategy = STRATEGY_THROWING.replace("EXCEPTION", "new Noisy(drone)");
            Map<?, ?> noisy = run(files(strategy, "Noisy", "public class Noisy extends RuntimeException {\n    private final Drone drone;\n\n"
                    + "    public Noisy(Drone drone) {\n        this.drone = drone;\n    }\n\n    public String getMessage() {\n"
                    + "        drone.moveEast();\n        drone.watch(\"late\", 1);\n        return \"noisy\";\n    }\n}\n")).envelope();
            Map<?, ?> control = run(files(STRATEGY_THROWING.replace("EXCEPTION", "new Quiet()"), "Quiet",
                    "public class Quiet extends RuntimeException {\n    public String getMessage() {\n        return \"quiet\";\n    }\n}\n")).envelope();
            equal("runtime_error", noisy.get("status"), "status");
            equal(UNREADABLE, at(noisy, "run", "runtimeError", "message"), "message: the drone call threw");
            equal(at(control, "run", "frames"), at(noisy, "run", "frames"), "frames equal the control run's");
            equal(at(control, "run", "ticks"), at(noisy, "run", "ticks"), "ticks equal the control run's");
        });

        kit.test("run command: a getStackTrace() that throws leaves the location unknown and the message intact", () -> {
            // The standard Gate denies StackTraceElement (see the next test); the engine must still cope if a
            // future allowlist lets a player override getStackTrace(), so this run widens the allowlist.
            Gate widened = new Gate(AllowList.STANDARD.with(AllowList.TypeRule.allExcept("java.lang.StackTraceElement")),
                    FeatureSet.of(Map.of(), java.util.Set.of()), List.of());
            Map<?, ?> error = runtimeErrorOf(STRATEGY_THROWING.replace("EXCEPTION", "new Hidden()"), "Hidden", HIDDEN, widened);
            java.util.Map<String, Object> expected = new java.util.HashMap<>();
            expected.put("type", "Hidden");
            expected.put("message", "hidden");
            expected.put("file", null);
            expected.put("line", null);
            equal(expected, error, "runtime error");
        });

        kit.test("run command: without -XX:+ExitOnOutOfMemoryError a real heap exhaustion is memory_limit, frames kept", () -> {
            String program = "drone.moveEast();\nint[][] hog = new int[100000][];\nfor (int i = 0; i < hog.length; i++) {\n"
                    + "    hog[i] = new int[100000];\n}\n";
            Map<?, ?> envelope = run(body(program)).envelope();
            equal("memory_limit", envelope.get("status"), "status");
            equal(null, at(envelope, "run", "runtimeError"), "runtime error");
            equal(List.of("move", "end"), kinds(envelope), "frames");
        });

        kit.test("run command: a runtime error in another file names that file and the editor line", () -> {
            String strategy = "public class Strategy {\n    public void run(Drone drone, Farm farm) {\n        new Helper().crash();\n    }\n}\n";
            String helper = "public class Helper {\n    public void crash() {\n        int[] cells = new int[1];\n        cells[2] = 1;\n    }\n}\n";
            Map<?, ?> envelope = run(request("none", "[{\"name\":\"Strategy.java\",\"content\":" + farmbots.core.JsonOut.quote(strategy)
                    + "},{\"name\":\"Helper.java\",\"content\":" + farmbots.core.JsonOut.quote(helper) + "}]")).envelope();
            equal("runtime_error", envelope.get("status"), "status");
            equal("ArrayIndexOutOfBoundsException", at(envelope, "run", "runtimeError", "type"), "type");
            equal("Helper.java", at(envelope, "run", "runtimeError", "file"), "file");
            equal(4L, at(envelope, "run", "runtimeError", "line"), "line");
        });

        kit.test("run command: run mode pins Locale.ROOT and UTC, whatever the JVM's defaults", () -> {
            Locale savedLocale = Locale.getDefault();
            Locale savedDisplay = Locale.getDefault(Locale.Category.DISPLAY);
            Locale savedFormat = Locale.getDefault(Locale.Category.FORMAT);
            TimeZone savedZone = TimeZone.getDefault();
            Result result;
            try {
                // Turkish lower-cases I to a dotless i and groups digits with dots; Auckland is 12 or 13 hours ahead of UTC.
                Locale.setDefault(Locale.forLanguageTag("tr-TR"));
                TimeZone.setDefault(TimeZone.getTimeZone("Pacific/Auckland"));
                result = run(body("System.out.println(String.format(\"%tZ\", 0L));\nSystem.out.println(\"TITLE\".toLowerCase());\n"
                        + "System.out.println(String.format(\"%,d\", 1234567));\n"));
            } finally {
                Locale.setDefault(savedLocale);
                Locale.setDefault(Locale.Category.DISPLAY, savedDisplay);
                Locale.setDefault(Locale.Category.FORMAT, savedFormat);
                TimeZone.setDefault(savedZone);
            }
            Map<?, ?> envelope = result.envelope();
            equal("ok", envelope.get("status"), "status");
            equal("UTC\ntitle\n1,234,567\n", at(envelope, "run", "stdout"), "time zone, case mapping and number format");
        });

        kit.test("run command: engine objects print a constant text, never an identity hash", () -> {
            Map<?, ?> envelope = run(body("System.out.println(drone);\nSystem.out.println(farm);\nSystem.out.println(drone.scan());\n"
                    + "System.out.println(farm.tileAt(0, 0).toString());\n")).envelope();
            equal("ok", envelope.get("status"), "status");
            equal("Drone\nFarm\nTile\nTile\n", at(envelope, "run", "stdout"), "stdout");
        });

        kit.test("run command: a ClassCastException's message names the player's loader without its identity hash", () -> {
            Map<?, ?> envelope = run(body("Object text = \"text\";\nStrategy strategy = (Strategy) text;\n")).envelope();
            equal("runtime_error", envelope.get("status"), "status");
            String message = (String) at(envelope, "run", "runtimeError", "message");
            check(message.contains("of loader 'player')") && !message.matches("(?s).*@[0-9a-f]+.*"), "message: " + message);
        });

        kit.test("run command: a runtime error reports type, message and line, keeping earlier frames", () -> {
            Map<?, ?> envelope = run(body("drone.moveEast();\nint zero = 0;\nint q = 1 / zero;\n")).envelope();
            equal("runtime_error", envelope.get("status"), "status");
            equal(Map.of("type", "ArithmeticException", "message", "/ by zero", "file", "Strategy.java", "line", 3L), at(envelope, "run", "runtimeError"),
                    "runtime error");
            equal(List.of("move", "end"), kinds(envelope), "frames");
        });

        kit.test("run command: at the deadline an engine call stops the run as time_limit before the watchdog acts", () -> {
            long started = System.nanoTime();
            Result result = run(body("while (true) {\n    for (int i = 0; i < 1000000; i++) {\n    }\n    drone.x();\n}\n"), 300, 5_000);
            long millis = (System.nanoTime() - started) / 1_000_000;
            equal(0, result.code(), "exit code");
            equal(List.of(), result.halts(), "halts");
            equal("time_limit", result.envelope().get("status"), "status");
            check(millis < 5_000, "ended at the deadline, not the grace: " + millis + " ms");
        });

        kit.test("run command: past deadline + grace the watchdog writes time_limit and halts with 0; the late run writes nothing", () -> {
            String program = "drone.moveEast();\nlong n = 0;\nfor (long i = 0; i < 1500000000L; i++) {\n    n += i;\n}\nSystem.out.println(n);\n";
            Result result = run(body(program), 200, 100);
            equal(0, result.code(), "exit code");
            equal(List.of(0), result.halts(), "halts");
            Map<?, ?> envelope = result.envelope();
            equal("time_limit", envelope.get("status"), "status");
            equal(List.of("move", "end"), kinds(envelope), "partial frames");
        });
    }
}
