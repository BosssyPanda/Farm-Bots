package farmbots.tools;

import farmbots.api.Crop;
import farmbots.core.BudgetStop;
import farmbots.core.Clock;
import farmbots.core.Diagnostic;
import farmbots.core.DroneImpl;
import farmbots.core.Envelope;
import farmbots.core.FarmWorld;
import farmbots.core.JsonOut;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.Plot;
import farmbots.core.Rehearsal;
import farmbots.core.RunSession;
import farmbots.core.Status;
import farmbots.core.TraceRecorder;
import farmbots.core.Watchdog;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.Harness;
import farmbots.harness.Hashes;
import farmbots.harness.ObjectiveSpec;
import farmbots.harness.SpecError;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerClassLoader;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.SourceMap;
import farmbots.verify.StructureRules;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * The keys mode of the content tool (U3 and U4, engine half; docs/content/steps.md "Answer keys"). Each program of each
 * browser step runs once on the step's one literal field, as the visible case of a run does (its own class loader,
 * budget, tick limit and deadline), and one browser-run record says what happened: the status, the run as an
 * envelope (its "run" is what the browser replays), the editor line of the player code behind each action frame, and
 * the end state that a Predict's measure reads. scripts/content/keys.mjs turns the records into answer keys and
 * problems: this class judges nothing.
 */
final class KeyMaker {
    /** The status of a run that ended because its ticks ran out (the run itself ends with status ok). */
    static final String OUT_OF_TICKS = "out_of_ticks";
    private static final String CHECK_ID = "runs";
    private static final String CHECK_CATEGORY = "Runs";
    private static final String LABEL = "the step's field";
    private static final String ENGINE = "content-tool";
    private static final String RUN_ID = "key";
    /** Where the probes of an instrumented program look for their recorder (RunCommand's debug mode uses the same key). */
    private static final String TRACE_KEY = "farmbots.trace";
    private static final long NANOS_PER_MILLI = 1_000_000L;
    private static final long MILLIS_PER_SECOND = 1_000L;

    /** A browser step as an objective with one literal case. The harness wants a check; nothing reads it. */
    private record KeySpec(String id, Case kase, List<StructureRules.Rule> structureRules, Set<String> featuresUnlocked) implements ObjectiveSpec {
        @Override
        public int caseCount() {
            return 1;
        }

        @Override
        public int minCases() {
            return 1;
        }

        @Override
        public Case makeCase(CaseRng rng, int index) {
            return kase;
        }

        @Override
        public List<Check> checks() {
            return List.of(new Check(CHECK_ID, CHECK_CATEGORY, (state, result) -> result.pass()));
        }
    }

    private final KeyPlan plan;
    private final Map<String, FeatureSet.Unlock> features;
    private final ToolReport report;
    private final PlayerCompiler compiler = new PlayerCompiler();
    private final StackWalker walker = StackWalker.getInstance(StackWalker.Option.RETAIN_CLASS_REFERENCE);
    private int programs;
    private int runs;

    KeyMaker(KeyPlan plan, Map<String, FeatureSet.Unlock> features, ToolReport report) {
        this.plan = plan;
        this.features = Map.copyOf(features);
        this.report = report;
    }

    void run() {
        long started = System.nanoTime();
        for (KeyPlan.Step step : plan.steps()) {
            KeySpec spec;
            Gate gate;
            try {
                spec = spec(step);
                gate = Harness.gate(spec, FeatureSet.of(features, spec.featuresUnlocked()));
            } catch (RuntimeException e) {
                report.problem(step.id(), null, "cannot be set up: " + e.getMessage());
                continue;
            }
            for (KeyPlan.Program program : step.programs()) {
                programs++;
                runProgram(step, spec, gate, program);
            }
        }
        report.done(ContentTool.KEYS, plan.steps().size(), programs, runs, (System.nanoTime() - started) / NANOS_PER_MILLI);
    }

    private void runProgram(KeyPlan.Step step, KeySpec spec, Gate gate, KeyPlan.Program program) {
        String id = step.id();
        String name = program.name();
        PlayerCompiler.Compilation compilation;
        try {
            compilation = compiler.compile(step.wrapper(), program.files(), gate);
        } catch (RuntimeException e) {
            report.problem(id, name, "the Gate threw " + e);
            return;
        }
        if (compilation.crashDetail() != null) {
            report.problem(id, name, "the compiler or the Gate crashed: " + compilation.crashDetail());
            return;
        }
        if (!compilation.ok()) {
            report.browserRun(new ToolReport.BrowserRun(id, name, compilation.status().wire(), StepChecker.first(compilation), null, null, null, null));
            return;
        }
        OutputCap cap = new OutputCap(Limits.MAX_STDOUT_BYTES);
        Harness harness;
        try {
            harness = new Harness(spec, compilation, cap, Clock.SYSTEM, Harness.VISIBLE_SEED, Hashes.codeHash(step.wrapper(), program.files()),
                    ContentChecker.CASE_DEADLINE_MILLIS);
        } catch (SpecError e) {
            report.problem(id, name, "cannot be run: " + e.getMessage());
            return;
        }
        Optional<Diagnostic> missing = harness.missingMethod();
        if (missing.isPresent()) {
            report.browserRun(new ToolReport.BrowserRun(id, name, Status.COMPILE_ERROR.wire(), missing.get().message(), null, null, null, null));
            return;
        }
        Rehearsal.run();
        RunSession session = harness.visibleSession();
        String[] lines = new String[Limits.MAX_FRAMES];
        session.listen(index -> lines[index] = lineOf(compilation));
        Harness.VisibleOutcome outcome;
        try {
            outcome = visible(harness, cap, id, name);
        } catch (SpecError e) {
            report.problem(id, name, "cannot be judged: " + e.getMessage());
            return;
        }
        runs++;
        CaseState.Thrown thrown = outcome.thrown();
        Envelope.RuntimeError error = thrown == null ? null
                : new Envelope.RuntimeError(thrown.type(), thrown.message() == null ? "" : thrown.message(), thrown.file(), thrown.line());
        Envelope.RunPart part = session.runPart(error).withCall(harness.visibleCall());
        boolean outOfTicks = outcome.status() == Status.OK && session.limitReached().filter(reason -> reason == BudgetStop.Reason.TICKS).isPresent();
        String envelope = new String(new Envelope(outcome.status(), RUN_ID, step.harnessId(), List.of(), part, ENGINE, 0).toJson(), StandardCharsets.UTF_8);
        report.browserRun(new ToolReport.BrowserRun(id, name, outOfTicks ? OUT_OF_TICKS : outcome.status().wire(), thrown == null ? null : describe(thrown),
                envelope, lines(lines, part.recording().frames().size()), end(session, harness),
                step.traced() && thrown == null && !outOfTicks ? trace(step, spec, gate, program, compilation) : null));
    }

    /** The visible run with the player's output captured, under the run's deadline. */
    private Harness.VisibleOutcome visible(Harness harness, OutputCap cap, String id, String name) {
        PrintStream out = System.out;
        PrintStream err = System.err;
        PrintStream capture = new PrintStream(cap, true, StandardCharsets.UTF_8);
        long started = System.nanoTime();
        Watchdog watchdog = Watchdog.start(Clock.SYSTEM, started + ContentChecker.RUN_DEADLINE_MILLIS * NANOS_PER_MILLI,
                started + (ContentChecker.RUN_DEADLINE_MILLIS + ContentChecker.RUN_GRACE_MILLIS) * NANOS_PER_MILLI, harness::expire, () -> hung(id, name));
        try {
            System.setOut(capture);
            System.setErr(capture);
            return harness.runVisible();
        } finally {
            System.setOut(out);
            System.setErr(err);
            watchdog.cancel();
        }
    }

    /**
     * Every line the program runs, in order (the step debugger's trace): the same program once more, with probes in it, on a
     * field of its own. Null when the probed text does not compile: the step then lights only the lines of its actions.
     */
    private String trace(KeyPlan.Step step, KeySpec spec, Gate gate, KeyPlan.Program program, PlayerCompiler.Compilation compilation) {
        PlayerCompiler.Compilation probed = compiler.instrumented(step.wrapper(), program.files(), gate, compilation);
        if (probed == null) {
            return null;
        }
        OutputCap cap = new OutputCap(Limits.MAX_STDOUT_BYTES);
        Harness harness = new Harness(spec, probed, cap, Clock.SYSTEM, Harness.VISIBLE_SEED, Hashes.codeHash(step.wrapper(), program.files()),
                ContentChecker.CASE_DEADLINE_MILLIS);
        TraceRecorder trace = new TraceRecorder(harness.visibleSession()::frameCount);
        System.getProperties().put(TRACE_KEY, trace);
        try {
            visible(harness, cap, step.id(), program.name());
        } finally {
            System.getProperties().remove(TRACE_KEY);
        }
        trace.finish(null, null, null);
        return trace.json();
    }

    /** The innermost player frame on this thread's stack as {"file", "line"} in the editor's lines, or null when there is none. */
    private String lineOf(PlayerCompiler.Compilation compilation) {
        try {
            Optional<StackWalker.StackFrame> frame = walker.walk(frames -> frames.filter(KeyMaker::isPlayer).findFirst());
            if (frame.isEmpty()) {
                return null;
            }
            SourceMap map = compilation.sourceMaps().get(frame.get().getFileName());
            if (map == null) {
                return null;
            }
            return "{\"file\":" + JsonOut.quote(frame.get().getFileName()) + ",\"line\":" + map.editorLine(frame.get().getLineNumber()) + "}";
        } catch (StackOverflowError e) {
            // At the edge of a deep player stack the frame goes without its line rather than tearing the run.
            return null;
        }
    }

    private static boolean isPlayer(StackWalker.StackFrame frame) {
        return frame.getDeclaringClass().getClassLoader() instanceof PlayerClassLoader;
    }

    /** One entry per recorded frame: the action frames' lines, then null for the end frame. */
    private static String lines(String[] lines, int frames) {
        List<String> out = new ArrayList<>();
        for (int i = 0; i < frames; i++) {
            out.add(i < frames - 1 && lines[i] != null ? lines[i] : "null");
        }
        return "[" + String.join(",", out) + "]";
    }

    /** What the measures read: the drone's tile, the world's tick, the planted tiles, the last watch values and the returned value. */
    private static String end(RunSession session, Harness harness) {
        FarmWorld world = session.world();
        DroneImpl drone = session.drone();
        StringBuilder out = new StringBuilder();
        out.append("{\"x\":").append(drone.column()).append(",\"y\":").append(drone.row()).append(",\"tick\":").append(world.currentTick()).append(",\"tiles\":[");
        String comma = "";
        for (int y = 0; y < world.rows(); y++) {
            for (int x = 0; x < world.columns(); x++) {
                Crop crop = world.cropAt(x, y);
                if (crop != Crop.NONE) {
                    out.append(comma).append("{\"x\":").append(x).append(",\"y\":").append(y).append(",\"crop\":").append(JsonOut.quote(crop.name()))
                            .append(",\"ripe\":").append(world.ripeAt(x, y)).append('}');
                    comma = ",";
                }
            }
        }
        out.append("],\"watches\":{");
        comma = "";
        for (Map.Entry<String, String> watch : session.watchValues().entrySet()) {
            out.append(comma).append(JsonOut.quote(watch.getKey())).append(':').append(watch.getValue());
            comma = ",";
        }
        Envelope.VisibleCall call = harness.visibleCall();
        out.append('}');
        if (!session.folder().snapshot().isEmpty()) {
            out.append(",\"files\":{");
            comma = "";
            for (Map.Entry<String, String> file : session.folder().snapshot().entrySet()) {
                out.append(comma).append(JsonOut.quote(file.getKey())).append(':').append(JsonOut.quote(file.getValue()));
                comma = ",";
            }
            out.append('}');
        }
        out.append(",\"returned\":").append(call == null || call.returned() == null ? "null" : JsonOut.quote(call.returned())).append('}');
        return out.toString();
    }

    private static String describe(CaseState.Thrown thrown) {
        return thrown.type() + (thrown.message() == null ? "" : ": " + thrown.message()) + (thrown.line() == null ? "" : " at " + thrown.file() + ":" + thrown.line());
    }

    private void hung(String id, String name) {
        report.problem(id, name, "was still running " + (ContentChecker.RUN_DEADLINE_MILLIS + ContentChecker.RUN_GRACE_MILLIS) / MILLIS_PER_SECOND
                + " s into its run; the content tool stopped");
        Runtime.getRuntime().halt(ContentTool.EXIT_HUNG);
    }

    /** The step as an objective: its call (and the method rule a call needs) on its one literal field. */
    private static KeySpec spec(KeyPlan.Step step) {
        String id = step.id();
        Map<?, ?> call = step.call();
        Case kase;
        List<StructureRules.Rule> rules = List.of();
        Plot field = plot(id, step.field());
        if (Boolean.TRUE.equals(call.get("run"))) {
            kase = new Case(LABEL, field, Call.run(), step.tickLimit());
        } else {
            String method = Plan.string(call, "method");
            List<String> params = new ArrayList<>();
            for (Object param : Plan.list(call.get("params"), id + ": call.params")) {
                params.add(String.valueOf(param));
            }
            List<?> args = Plan.list(call.get("args"), id + ": call.args");
            if (args.size() != params.size()) {
                throw new IllegalArgumentException(id + ": call.args must hold one value per param");
            }
            Call.Arg[] values = new Call.Arg[args.size()];
            for (int i = 0; i < values.length; i++) {
                values[i] = argument(id, params.get(i), args.get(i));
            }
            kase = new Case(LABEL, field, Call.method(method, values), step.tickLimit());
            rules = List.of(StructureRules.requiresMethod(method, params, Plan.string(call, "returns"), StructureRules.Caller.HARNESS));
        }
        return new KeySpec(step.harnessId(), kase, rules, step.features());
    }

    private static Call.Arg argument(String id, String type, Object value) {
        switch (type) {
            case "int":
                return Call.of(whole(id, value));
            case "boolean":
                if (value instanceof Boolean flag) {
                    return Call.of(flag.booleanValue());
                }
                break;
            case "String":
                if (value instanceof String text) {
                    return Call.of(text);
                }
                break;
            case "int[]":
                return Call.of(wholes(id, value));
            case "int[][]":
                List<?> rows = Plan.list(value, id + ": an int[][] argument");
                int[][] grid = new int[rows.size()][];
                for (int row = 0; row < grid.length; row++) {
                    grid[row] = wholes(id, rows.get(row));
                }
                return Call.of(grid);
            default:
                break;
        }
        throw new IllegalArgumentException(id + ": a " + type + " argument cannot be " + value);
    }

    private static Plot plot(String id, Map<?, ?> field) {
        Plot plot = Plot.of(Plan.count(field, "width"), Plan.count(field, "height"));
        for (Object item : listOrNone(field.get("crops"), id + ": field.crops")) {
            Map<?, ?> tile = Plan.object(item, id + ": a field crop");
            Crop crop = Crop.valueOf(Plan.string(tile, "crop"));
            plot = plot.withCrop(Plan.count(tile, "x"), Plan.count(tile, "y"), crop, Boolean.TRUE.equals(tile.get("ripe")) ? -crop.growTicks() : 0);
        }
        for (Object item : listOrNone(field.get("moisture"), id + ": field.moisture")) {
            Map<?, ?> tile = Plan.object(item, id + ": a moisture tile");
            plot = plot.withMoisture(Plan.count(tile, "x"), Plan.count(tile, "y"), Plan.count(tile, "value"));
        }
        if (field.get("moistureReadings") != null) {
            plot = plot.withMoistureReadings(wholes(id, field.get("moistureReadings")));
        }
        if (field.get("files") != null) {
            Map<?, ?> files = Plan.object(field.get("files"), id + ": field.files");
            for (Map.Entry<?, ?> file : files.entrySet()) {
                StringBuilder text = new StringBuilder();
                for (Object line : Plan.list(file.getValue(), id + ": the lines of " + file.getKey())) {
                    text.append(line).append('\n');
                }
                plot = plot.withFile(String.valueOf(file.getKey()), text.toString());
            }
        }
        return plot;
    }

    private static List<?> listOrNone(Object value, String what) {
        return value == null ? List.of() : Plan.list(value, what);
    }

    private static int whole(String id, Object value) {
        if (value instanceof Long number && number >= Integer.MIN_VALUE && number <= Integer.MAX_VALUE) {
            return number.intValue();
        }
        throw new IllegalArgumentException(id + ": " + value + " is not an int");
    }

    private static int[] wholes(String id, Object value) {
        List<?> items = Plan.list(value, id + ": a list of ints");
        int[] out = new int[items.size()];
        for (int i = 0; i < out.length; i++) {
            out[i] = whole(id, items.get(i));
        }
        return out;
    }
}
