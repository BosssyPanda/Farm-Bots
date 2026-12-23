package farmbots.tools;

import farmbots.api.Crop;
import farmbots.core.JsonOut;
import farmbots.core.Plot;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.function.Consumer;

/**
 * What one content tool run found, as records and as the JSON lines scripts/content/tool.mjs reads (one object
 * per line, written as each record arrives, so a long verify run shows progress):
 *
 * <pre>
 * {"kind":"problem","objective":"first-sprout","program":"fakes/two-tiles","message":"..."}   program null: the objective itself
 * {"kind":"verdict","objective":"first-sprout","program":"solution","seed":123,"status":"ok","verdict":"{...}"}
 * {"kind":"timing","objective":"first-sprout","seeds":50,"medianMillis":40,"maxMillis":95,"slowestSeed":-123}
 * {"kind":"start","objective":"store-the-reading","width":5,"height":2,"crops":[{"x":0,"y":0,"crop":"CORN","ripe":true}]}
 * {"kind":"done","mode":"verify","objectives":3,"programs":24,"runs":400,"millis":61000}
 * </pre>
 *
 * A verdict line carries the verdict's JSON bytes as a string, so two JVMs' lines compare byte for byte.
 */
public final class ToolReport {
    /** A content problem: what is wrong, about an objective's program (or the objective, when program is null). */
    public record Problem(String objective, String program, String message) {
        public Problem {
            Objects.requireNonNull(objective, "objective");
            Objects.requireNonNull(message, "message");
        }

        /** "first-sprout fakes/two-tiles: message", as the scripts print it. */
        public String render() {
            return objective + (program == null ? "" : " " + program) + ": " + message;
        }

        String toJson() {
            return "{\"kind\":\"problem\",\"objective\":" + JsonOut.quote(objective) + ",\"program\":" + (program == null ? "null" : JsonOut.quote(program))
                    + ",\"message\":" + JsonOut.quote(message) + "}";
        }
    }

    /** How long the reference's cases took per seed: the median and the slowest of its seeds' first runs, and that slowest seed. */
    public record Timing(String objective, int seeds, long medianMillis, long maxMillis, long slowestSeed) {
        /**
         * Why the timing breaks S4-Q5, or null when it does not. Read literally (fix round 1, Q6): every seed's cases
         * take at most {@link ContentChecker#REFERENCE_LIMIT_MILLIS}, so the slowest seed decides; the median is context.
         */
        public String overLimit() {
            if (maxMillis <= ContentChecker.REFERENCE_LIMIT_MILLIS) {
                return null;
            }
            return "takes " + maxMillis + " ms on seed " + slowestSeed + ", over the " + ContentChecker.REFERENCE_LIMIT_MILLIS
                    + " ms limit for each seed (S4-Q5); the median of its " + seeds + " seeds is " + medianMillis + " ms";
        }

        String toJson() {
            return "{\"kind\":\"timing\",\"objective\":" + JsonOut.quote(objective) + ",\"seeds\":" + seeds + ",\"medianMillis\":" + medianMillis
                    + ",\"maxMillis\":" + maxMillis + ",\"slowestSeed\":" + slowestSeed + "}";
        }
    }

    /** One program's run on one seed: its status and its verdict's JSON (null when the run had no verdict). */
    public record VerdictLine(String objective, String program, long seed, String status, String verdict) {
        String toJson() {
            return "{\"kind\":\"verdict\",\"objective\":" + JsonOut.quote(objective) + ",\"program\":" + JsonOut.quote(program) + ",\"seed\":" + seed
                    + ",\"status\":" + JsonOut.quote(status) + ",\"verdict\":" + (verdict == null ? "null" : JsonOut.quote(verdict)) + "}";
        }
    }

    /**
     * One browser step program's run on its field (the keys mode): its status (a run status's wire name, or
     * "out_of_ticks" for a run that ended because its ticks ran out), the first diagnostic or the runtime error's
     * words, and as JSON (null when nothing ran) the run's envelope, whose "run" is what the browser replays, the
     * source line of each of its frames ({"file", "line"} in the editor's lines, null for none) and the end state.
     */
    public record BrowserRun(String step, String program, String status, String message, String envelope, String lines, String end, String trace) {
        public BrowserRun {
            Objects.requireNonNull(step, "step");
            Objects.requireNonNull(program, "program");
            Objects.requireNonNull(status, "status");
        }

        String toJson() {
            return "{\"kind\":\"browser-run\",\"step\":" + JsonOut.quote(step) + ",\"program\":" + JsonOut.quote(program) + ",\"status\":"
                    + JsonOut.quote(status) + ",\"message\":" + (message == null ? "null" : JsonOut.quote(message)) + ",\"envelope\":"
                    + (envelope == null ? "null" : envelope) + ",\"lines\":" + (lines == null ? "null" : lines) + ",\"end\":" + (end == null ? "null" : end)
                    + ",\"trace\":" + (trace == null ? "null" : trace) + "}";
        }
    }

    /**
     * The field a challenge's visible case starts on, for a challenge where Bossy acts: its size and the crops that stand on it before
     * the first action. content:verify keeps it (start-fields.lock.json), so the island shows it before Run is pressed.
     */
    record StartField(String objective, Plot plot) {
        String toJson() {
            StringBuilder crops = new StringBuilder();
            for (int y = 0; y < plot.height(); y++) {
                for (int x = 0; x < plot.width(); x++) {
                    Crop crop = plot.cropAt(x, y);
                    if (crop != Crop.NONE) {
                        crops.append(crops.isEmpty() ? "" : ",").append("{\"x\":").append(x).append(",\"y\":").append(y).append(",\"crop\":")
                                .append(JsonOut.quote(crop.name())).append(",\"ripe\":").append(plot.plantedAt(x, y) + crop.growTicks() <= 0).append("}");
                    }
                }
            }
            return "{\"kind\":\"start\",\"objective\":" + JsonOut.quote(objective) + ",\"width\":" + plot.width() + ",\"height\":" + plot.height()
                    + ",\"crops\":[" + crops + "]}";
        }
    }

    private final Consumer<String> sink;
    private final List<Problem> problems = new ArrayList<>();
    private final List<Timing> timings = new ArrayList<>();
    private final List<VerdictLine> verdicts = new ArrayList<>();
    private final List<BrowserRun> browserRuns = new ArrayList<>();

    /** Every record also goes to sink as its JSON line. */
    ToolReport(Consumer<String> sink) {
        this.sink = Objects.requireNonNull(sink, "sink");
    }

    /** Safe from the tool's watchdog thread, which reports a hung program just before it halts the JVM. */
    synchronized void problem(String objective, String program, String message) {
        Problem problem = new Problem(objective, program, message);
        problems.add(problem);
        sink.accept(problem.toJson());
    }

    synchronized Timing timing(String objective, int seeds, long medianMillis, long maxMillis, long slowestSeed) {
        Timing timing = new Timing(objective, seeds, medianMillis, maxMillis, slowestSeed);
        timings.add(timing);
        sink.accept(timing.toJson());
        return timing;
    }

    synchronized void verdict(String objective, String program, long seed, String status, String verdict) {
        VerdictLine line = new VerdictLine(objective, program, seed, status, verdict);
        verdicts.add(line);
        sink.accept(line.toJson());
    }

    synchronized void startField(StartField start) {
        sink.accept(start.toJson());
    }

    synchronized void browserRun(BrowserRun run) {
        browserRuns.add(run);
        sink.accept(run.toJson());
    }

    synchronized void done(String mode, int objectives, int programs, int runs, long millis) {
        sink.accept("{\"kind\":\"done\",\"mode\":" + JsonOut.quote(mode) + ",\"objectives\":" + objectives + ",\"programs\":" + programs + ",\"runs\":"
                + runs + ",\"millis\":" + millis + "}");
    }

    public synchronized List<Problem> problems() {
        return List.copyOf(problems);
    }

    public synchronized List<Timing> timings() {
        return List.copyOf(timings);
    }

    public synchronized List<VerdictLine> verdicts() {
        return List.copyOf(verdicts);
    }

    public synchronized List<BrowserRun> browserRuns() {
        return List.copyOf(browserRuns);
    }
}
