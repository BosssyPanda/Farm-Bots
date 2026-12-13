package farmbots.step;

import farmbots.cli.MiniJson;
import farmbots.verify.SourceFile;
import farmbots.verify.Wrapper;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * One server-run lesson step as content:gen generates it (StepIndex.json; scripts/content/steps.mjs
 * stepEnginePayload; docs/design/u2-step-runs.md): its kind, wrapper, features, comparison rules, case recipe, scaffold
 * with its edit region and the author's reference program. Parsed with {@link MiniJson}; an unreadable step is a
 * {@link StepError}.
 */
public final class StepDef {
    /** The kind of step: what the player edits. */
    public enum Kind {
        TWEAK("tweak"),
        FIX("fix"),
        WRITE("write");

        private final String wire;

        Kind(String wire) {
            this.wire = wire;
        }

        static Kind of(String wire) {
            for (Kind kind : values()) {
                if (kind.wire.equals(wire)) {
                    return kind;
                }
            }
            throw new StepError("a step's kind is tweak, fix or write, not " + wire);
        }
    }

    /** How counted operations are compared with the reference's. */
    public enum Ops {
        EQUAL,
        AT_MOST,
        IGNORE;

        static Ops of(String wire) {
            switch (wire) {
                case "equal":
                    return EQUAL;
                case "atMost":
                    return AT_MOST;
                case "ignore":
                    return IGNORE;
                default:
                    throw new StepError("compare.ops is equal, atMost or ignore, not " + wire);
            }
        }
    }

    /** Where the player's edit goes in the file {@code file}: text = prefix + edit + suffix; given is what the scaffold holds there. */
    public record Region(String file, String kind, String prefix, String given, String suffix) {
        public static final String TOKEN = "token";
        public static final String LINES = "lines";
    }

    private final String id;
    private final String harnessId;
    private final Kind kind;
    private final Wrapper wrapper;
    private final Set<String> features;
    private final Ops ops;
    private final boolean position;
    private final boolean ticks;
    private final int maxLines;
    private final String symptom;
    private final Map<?, ?> cases;
    private final List<SourceFile> scaffold;
    private final Region region;
    private final List<SourceFile> reference;

    private StepDef(Map<?, ?> json) {
        this.id = string(json, "id");
        this.harnessId = string(json, "harnessId");
        this.kind = Kind.of(string(json, "kind"));
        this.wrapper = Wrapper.fromWire(string(json, "wrapper")).orElseThrow(() -> new StepError("a step's wrapper is strategy-body or none"));
        this.features = Set.copyOf(strings(json.get("features"), "features"));
        Map<?, ?> compare = object(json.get("compare"), "compare");
        this.ops = Ops.of(string(compare, "ops"));
        this.position = bool(compare, "position");
        this.ticks = bool(compare, "ticks");
        Object lines = json.get("maxLines");
        this.maxLines = lines == null ? 0 : integer(lines, "maxLines");
        Object text = json.get("symptom");
        this.symptom = text == null ? null : text(text, "symptom");
        this.cases = object(json.get("cases"), "cases");
        Map<?, ?> scaffoldJson = object(json.get("scaffold"), "scaffold");
        this.scaffold = files(scaffoldJson.get("files"), "scaffold.files");
        Object regionJson = scaffoldJson.get("region");
        if (regionJson == null) {
            this.region = null;
        } else {
            Map<?, ?> r = object(regionJson, "scaffold.region");
            this.region = new Region(string(r, "file"), string(r, "kind"), string(r, "prefix"), string(r, "given"), string(r, "suffix"));
        }
        this.reference = files(object(json.get("reference"), "reference").get("files"), "reference.files");
        if (kind == Kind.FIX ? region != null : region == null) {
            throw new StepError("a " + id + " step " + (kind == Kind.FIX ? "has no edit region" : "needs an edit region"));
        }
        if (kind == Kind.FIX && symptom == null) {
            throw new StepError("a fix step needs its symptom");
        }
    }

    /** Parses one step's JSON; a StepError for anything the generated payload should never hold. */
    public static StepDef parse(String json) {
        Objects.requireNonNull(json, "json");
        try {
            return new StepDef(object(MiniJson.parse(json), "the step"));
        } catch (MiniJson.ParseException e) {
            throw new StepError("the step's JSON is malformed: " + e.getMessage(), e);
        }
    }

    public String id() {
        return id;
    }

    /** The id the harness knows the step by (lowercase words joined by hyphens). */
    public String harnessId() {
        return harnessId;
    }

    public Kind kind() {
        return kind;
    }

    public Wrapper wrapper() {
        return wrapper;
    }

    /** The Java feature ids the step may use: its concept's unlocks up to its gate challenge, plus its own list. */
    public Set<String> features() {
        return features;
    }

    public Ops ops() {
        return ops;
    }

    public boolean comparePosition() {
        return position;
    }

    public boolean compareTicks() {
        return ticks;
    }

    /** A write step's cap on code lines in the edit (0 for the other kinds). */
    public int maxLines() {
        return maxLines;
    }

    /** A fix step's authored symptom, shown whole when the bug is still there; null for the other kinds. */
    public String symptom() {
        return symptom;
    }

    /** The case recipe, as parsed JSON (see {@link CaseSpecs}). */
    Map<?, ?> cases() {
        return cases;
    }

    /** The files the player first sees, edit region included. */
    public List<SourceFile> scaffold() {
        return scaffold;
    }

    /** The edit region; null for a fix step (the whole program is editable). */
    public Region region() {
        return region;
    }

    /** The author's correct program, in the scaffold's files. */
    public List<SourceFile> reference() {
        return reference;
    }

    private static Map<?, ?> object(Object value, String what) {
        if (!(value instanceof Map)) {
            throw new StepError(what + " must be a JSON object");
        }
        return (Map<?, ?>) value;
    }

    private static String string(Map<?, ?> json, String key) {
        return text(json.get(key), key);
    }

    private static String text(Object value, String what) {
        if (!(value instanceof String)) {
            throw new StepError(what + " must be a string");
        }
        return (String) value;
    }

    private static boolean bool(Map<?, ?> json, String key) {
        Object value = json.get(key);
        if (!(value instanceof Boolean)) {
            throw new StepError(key + " must be true or false");
        }
        return (Boolean) value;
    }

    private static int integer(Object value, String what) {
        if (!(value instanceof Long)) {
            throw new StepError(what + " must be a whole number");
        }
        return Math.toIntExact((Long) value);
    }

    private static List<String> strings(Object value, String what) {
        if (!(value instanceof List)) {
            throw new StepError(what + " must be a list of strings");
        }
        List<String> out = new ArrayList<>();
        for (Object item : (List<?>) value) {
            out.add(text(item, what));
        }
        return out;
    }

    private static List<SourceFile> files(Object value, String what) {
        if (!(value instanceof List) || ((List<?>) value).isEmpty()) {
            throw new StepError(what + " must be a list of files");
        }
        List<SourceFile> out = new ArrayList<>();
        for (Object item : (List<?>) value) {
            Map<?, ?> file = object(item, what);
            out.add(new SourceFile(string(file, "name"), string(file, "text")));
        }
        return List.copyOf(out);
    }
}
