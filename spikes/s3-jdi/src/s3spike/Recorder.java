package s3spike;

import com.sun.jdi.request.EventRequest;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import java.util.zip.GZIPOutputStream;

/**
 * Spike S3 debug-run recorder. One JVM: compile the player program in-process with {@code -g},
 * write the classes to a temp dir, launch the debuggee under JDI, record a line trace, write the
 * recording. The last stdout line is a one-line JSON summary for the drivers.
 *
 * <pre>
 * java -cp s3-spike.jar s3spike.Recorder golden &lt;dir&gt; [--main Main] --out rec.json [options]
 * java -cp s3-spike.jar s3spike.Recorder workload &lt;steps&gt; --out rec.json [options]
 * options: --suspend thread|all   --debuggee "&lt;jvm flags&gt;"   --cap N   --timeout-ms N   --concat inline|indy
 *          --reads lazy|all (default lazy; "all" re-reads every value at every stop, the reference for exactness)
 * </pre>
 *
 * Timing origin: {@code -Ds3.t0=<epoch ns>} taken by the caller just before exec; without it, the
 * process start instant from ProcessHandle.
 */
public final class Recorder {
    static final String DEFAULT_DEBUGGEE = "-XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xmx384m -XX:+ExitOnOutOfMemoryError";
    private static final int DEFAULT_CAP = 20_000;
    private static final long DEFAULT_TIMEOUT_MS = 10_000;

    private Recorder() {
    }

    public static void main(String[] args) throws Exception {
        long mainNanos = System.nanoTime();
        long mainEpoch = epochNanos();
        Map<String, String> options = new LinkedHashMap<>();
        List<String> positional = new ArrayList<>();
        for (int i = 0; i < args.length; i++) {
            if (args[i].startsWith("--")) {
                options.put(args[i].substring(2), args[++i]);
            } else {
                positional.add(args[i]);
            }
        }
        if (positional.size() != 2 || !options.containsKey("out")) {
            System.err.println("usage: Recorder golden <dir> | workload <steps>  --out <file> [--main C] [--suspend thread|all] [--debuggee flags] [--cap N] [--timeout-ms N] [--concat inline|indy] [--reads lazy|all]");
            System.exit(64);
        }
        String mode = positional.get(0);
        Map<String, String> sources = new LinkedHashMap<>();
        String mainClass;
        int expectedSteps = -1;
        if (mode.equals("golden")) {
            mainClass = options.getOrDefault("main", "Main");
            try (Stream<Path> files = Files.list(Paths.get(positional.get(1)))) {
                for (Path file : files.filter(p -> p.toString().endsWith(".java")).sorted(Comparator.comparing(Path::toString)).toList()) {
                    sources.put(file.getFileName().toString(), Files.readString(file));
                }
            }
        } else if (mode.equals("workload")) {
            expectedSteps = Integer.parseInt(positional.get(1));
            mainClass = "Workload";
            sources.put("Workload.java", Programs.workload(expectedSteps));
        } else {
            throw new IllegalArgumentException("unknown mode " + mode);
        }

        List<String> javacOptions = new ArrayList<>(List.of("-g", "-proc:none", "-implicit:none"));
        if (!options.getOrDefault("concat", "inline").equals("indy")) {
            javacOptions.add("-XDstringConcat=inline"); // StringBuilder chains: no invokedynamic bootstrap in the debuggee
        }
        Map<String, byte[]> classes;
        try {
            classes = PlayerCompiler.compile(sources, javacOptions);
        } catch (PlayerCompiler.CompileError error) {
            System.err.print(error.getMessage());
            System.out.println("{\"ok\":false,\"error\":\"compile\"}");
            System.exit(2);
            return;
        }
        long compiledNanos = System.nanoTime();
        Path classDir = Files.createTempDirectory("s3-classes-");
        Map<String, ClassInfo> infos = new LinkedHashMap<>();
        for (Map.Entry<String, byte[]> entry : classes.entrySet()) {
            infos.put(entry.getKey(), ClassInfo.parse(entry.getValue()));
        }
        String reads = options.getOrDefault("reads", "lazy");
        Tracer tracer = new Tracer(infos, reads);
        Session.Marks marks;
        try {
            for (Map.Entry<String, byte[]> entry : classes.entrySet()) {
                Path target = classDir.resolve(entry.getKey().replace('.', '/') + ".class");
                Files.createDirectories(target.getParent());
                Files.write(target, entry.getValue());
            }
            int suspend = options.getOrDefault("suspend", "thread").equals("all") ? EventRequest.SUSPEND_ALL : EventRequest.SUSPEND_EVENT_THREAD;
            Session session = new Session(classDir, mainClass, options.getOrDefault("debuggee", DEFAULT_DEBUGGEE), suspend,
                    Integer.parseInt(options.getOrDefault("cap", String.valueOf(DEFAULT_CAP))),
                    Long.parseLong(options.getOrDefault("timeout-ms", String.valueOf(DEFAULT_TIMEOUT_MS))));
            marks = session.run(tracer);
        } finally {
            deleteTree(classDir);
        }

        String end = "{\"reason\":" + Json.quote(marks.endReason) + ",\"steps\":" + tracer.steps() + ",\"exit\":" + marks.exitCode
                + ",\"outputTruncated\":" + tracer.outputTruncated() + "}";
        byte[] recording = tracer.toJson(mainClass, end).getBytes(StandardCharsets.UTF_8);
        Path out = Paths.get(options.get("out"));
        Files.write(out, recording);
        long writtenNanos = System.nanoTime();
        long writtenEpoch = epochNanos();

        long t0 = originEpochNanos();
        long gzipStart = System.nanoTime();
        long gzipped = gzipSize(recording);
        long gzipNanos = System.nanoTime() - gzipStart;
        String sha = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(recording));
        long recorderCpu = ProcessHandle.current().info().totalCpuDuration().map(d -> d.toMillis()).orElse(-1L);

        boolean countOk = expectedSteps < 0 || expectedSteps == tracer.steps();
        StringBuilder summary = new StringBuilder("{");
        field(summary, "ok", String.valueOf(countOk && marks.exitCode == 0 && marks.endReason.equals("exit")));
        field(summary, "mode", Json.quote(mode));
        field(summary, "steps", String.valueOf(tracer.steps()));
        field(summary, "a", ms(writtenEpoch - t0));
        boolean died = marks.vmDeath != 0; // no VMDeath when the run was ended by the cap or the watchdog
        field(summary, "b", died ? ms(marks.vmDeath - marks.vmStart) : "null");
        field(summary, "jvm", ms(mainEpoch - t0));
        field(summary, "compile", ms(compiledNanos - mainNanos));
        field(summary, "launch", ms(marks.launched - marks.launchStart));
        field(summary, "toFirst", ms(marks.firstStop - marks.vmStart));
        field(summary, "stops", ms(marks.lastStop - marks.firstStop));
        field(summary, "exitWait", died ? ms(marks.exited - marks.vmDeath) : "null");
        field(summary, "disc", died ? ms(marks.disconnected - marks.vmDeath) : "null");
        field(summary, "eof", ms(marks.outputClosed - marks.disconnected));
        field(summary, "inWait", ms(marks.waitNanos));
        field(summary, "inStep", ms(marks.stepNanos));
        field(summary, "inResume", ms(marks.resumeNanos));
        field(summary, "inDrain", ms(marks.drainNanos));
        field(summary, "write", ms(writtenNanos - marks.exited));
        field(summary, "raw", String.valueOf(recording.length));
        field(summary, "gz", String.valueOf(gzipped));
        field(summary, "gzMs", ms(gzipNanos));
        field(summary, "cpuRec", String.valueOf(recorderCpu));
        field(summary, "reads", Json.quote(reads));
        field(summary, "rFrames", String.valueOf(tracer.frameReads));
        field(summary, "rLocals", String.valueOf(tracer.localReads));
        field(summary, "rSlots", String.valueOf(tracer.localSlotsRead));
        field(summary, "rArrays", String.valueOf(tracer.arrayReads));
        field(summary, "rObjects", String.valueOf(tracer.objectReads + tracer.thisReads + tracer.staticReads));
        field(summary, "cpuDbg", String.valueOf(marks.debuggeeCpuMs));
        field(summary, "end", Json.quote(marks.endReason));
        field(summary, "exit", String.valueOf(marks.exitCode));
        field(summary, "sha", Json.quote(sha.substring(0, 16)));
        System.out.println(summary.append('}'));
        if (!countOk) {
            System.err.println("step count " + tracer.steps() + " != expected " + expectedSteps);
            System.exit(3);
        }
    }

    private static void field(StringBuilder out, String name, String value) {
        if (out.length() > 1) {
            out.append(',');
        }
        out.append('"').append(name).append("\":").append(value);
    }

    private static String ms(long nanos) {
        return String.valueOf(Math.round(nanos / 1e5) / 10.0);
    }

    private static long epochNanos() {
        Instant now = Instant.now();
        return now.getEpochSecond() * 1_000_000_000L + now.getNano();
    }

    private static long originEpochNanos() {
        String given = System.getProperty("s3.t0");
        if (given != null && !given.isBlank()) {
            return Long.parseLong(given.trim());
        }
        Instant start = ProcessHandle.current().info().startInstant().orElseThrow();
        return start.getEpochSecond() * 1_000_000_000L + start.getNano();
    }

    private static long gzipSize(byte[] data) throws IOException {
        CountingStream counter = new CountingStream();
        try (GZIPOutputStream gzip = new GZIPOutputStream(counter)) {
            gzip.write(data);
        }
        return counter.count;
    }

    private static void deleteTree(Path root) throws IOException {
        try (Stream<Path> paths = Files.walk(root)) {
            for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) {
                Files.deleteIfExists(path);
            }
        }
    }

    private static final class CountingStream extends OutputStream {
        long count;

        @Override
        public void write(int b) {
            count++;
        }

        @Override
        public void write(byte[] b, int off, int len) {
            count += len;
        }
    }
}
