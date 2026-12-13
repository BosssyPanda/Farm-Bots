package farmbots.test;

import farmbots.core.JsonOut;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * Throwaway lesson steps for the step-run tests, in the payload content:gen generates (scripts/content/steps.mjs
 * stepEnginePayload): no step exists in content/ yet, so every test step is built here. Each factory returns the step's
 * JSON; {@link #registry()} maps the step ids to it, as StepIndex::json does.
 */
final class StepFixtures {
    static final String TWEAK_ID = "T1.1/tweak";
    static final String FIX_ID = "T1.1/fix";
    static final String WRITE_ID = "T1.1/write";
    static final String WRITE_RUN_ID = "T1.1/write-2";

    /** The tweak's answer is WHEAT: the scaffold plants CORN on the second tile. */
    static final String TWEAK_PREFIX = "drone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop.";
    static final String TWEAK_SUFFIX = ");\n";
    static final String TWEAK_SCAFFOLD = TWEAK_PREFIX + "CORN" + TWEAK_SUFFIX;
    static final String TWEAK_REFERENCE = TWEAK_PREFIX + "WHEAT" + TWEAK_SUFFIX;

    /** The fix's bug: the loop stops one tile early. */
    static final String FIX_SCAFFOLD = fixProgram("farm.width() - 1");
    static final String FIX_REFERENCE = fixProgram("farm.width()");

    /** The write step's method: double its argument. */
    static final String WRITE_PREFIX = "public class Strategy {\n    public int doubleIt(int n) {\n";
    static final String WRITE_SUFFIX = "    }\n}\n";
    static final String WRITE_GIVEN = "        return 0;\n";
    static final String WRITE_SCAFFOLD = WRITE_PREFIX + WRITE_GIVEN + WRITE_SUFFIX;
    static final String WRITE_REFERENCE = WRITE_PREFIX + "        return n * 2;\n" + WRITE_SUFFIX;

    private StepFixtures() {
    }

    private static String fixProgram(String limit) {
        return "for (int x = 0; x < " + limit + "; x++) {\n    drone.plant(Crop.WHEAT);\n    if (x < farm.width() - 1) {\n        drone.moveEast();\n    }\n}\n";
    }

    static final String RUN_CASES = "{\"call\":{\"run\":true},\"plot\":{\"width\":[4,6],\"height\":[1,2]},\"tickLimit\":600}";
    static final String DOUBLE_CASES = "{\"call\":{\"method\":\"doubleIt\",\"params\":[\"int\"],\"returns\":\"int\","
            + "\"args\":[{\"kind\":\"int\",\"min\":1,\"max\":40}]},\"plot\":{\"width\":2,\"height\":1}}";
    static final String COMPARE_DEFAULT = "{\"ops\":\"equal\",\"position\":false,\"ticks\":false}";

    /** A step's JSON from its parts; region is null or {file, kind, prefix, given, suffix} as JSON. */
    static String json(String id, String kind, String wrapper, String cases, String compare, String maxLines, String symptom, String scaffold,
            String region, String reference) {
        String harnessId = id.toLowerCase(java.util.Locale.ROOT).replaceAll("[^a-z0-9]+", "-");
        return "{\"id\":" + JsonOut.quote(id) + ",\"harnessId\":" + JsonOut.quote(harnessId) + ",\"kind\":" + JsonOut.quote(kind) + ",\"wrapper\":"
                + JsonOut.quote(wrapper) + ",\"features\":[],\"compare\":" + compare + ",\"maxLines\":" + maxLines + ",\"symptom\":"
                + (symptom == null ? "null" : JsonOut.quote(symptom)) + ",\"cases\":" + cases + ",\"scaffold\":{\"files\":[{\"name\":\"Strategy.java\","
                + "\"text\":" + JsonOut.quote(scaffold) + "}],\"region\":" + region + "},\"reference\":{\"files\":[{\"name\":\"Strategy.java\",\"text\":"
                + JsonOut.quote(reference) + "}]}}";
    }

    static String region(String kind, String prefix, String given, String suffix) {
        return "{\"file\":\"Strategy.java\",\"kind\":" + JsonOut.quote(kind) + ",\"prefix\":" + JsonOut.quote(prefix) + ",\"given\":" + JsonOut.quote(given)
                + ",\"suffix\":" + JsonOut.quote(suffix) + "}";
    }

    static String tweak() {
        return json(TWEAK_ID, "tweak", "strategy-body", RUN_CASES, COMPARE_DEFAULT, "null", null, TWEAK_SCAFFOLD,
                region("token", TWEAK_PREFIX, "CORN", TWEAK_SUFFIX), TWEAK_REFERENCE);
    }

    static String fix() {
        return json(FIX_ID, "fix", "strategy-body", RUN_CASES, COMPARE_DEFAULT, "null", "Bossy leaves the last tile bare.", FIX_SCAFFOLD, "null",
                FIX_REFERENCE);
    }

    static String write() {
        return json(WRITE_ID, "write", "none", DOUBLE_CASES, COMPARE_DEFAULT, "3", null, WRITE_SCAFFOLD,
                region("lines", WRITE_PREFIX, WRITE_GIVEN, WRITE_SUFFIX), WRITE_REFERENCE);
    }

    /** The same write step with a different reference, for the content-error tests. */
    static String writeWithReference(String reference) {
        return json(WRITE_ID, "write", "none", DOUBLE_CASES, COMPARE_DEFAULT, "3", null, WRITE_SCAFFOLD,
                region("lines", WRITE_PREFIX, WRITE_GIVEN, WRITE_SUFFIX), reference);
    }

    /** A write step that moves the drone east twice; position and ticks are compared as asked, counted operations never. */
    static String moves(String id, boolean position, boolean ticks) {
        String prefix = "for (int i = 0; i < 2; i++) {\n";
        String suffix = "}\n";
        String given = "    drone.moveEast();\n";
        String cases = "{\"call\":{\"run\":true},\"plot\":{\"width\":[4,6],\"height\":2}}";
        String compare = "{\"ops\":\"ignore\",\"position\":" + position + ",\"ticks\":" + ticks + "}";
        return json(id, "write", "strategy-body", cases, compare, "3", null, prefix + given + suffix, region("lines", prefix, given, suffix),
                prefix + given + suffix);
    }

    static String movesWith(String edit) {
        return "for (int i = 0; i < 2; i++) {\n" + edit + "}\n";
    }

    /** The registry for the standard fixtures. */
    static Function<String, String> registry() {
        Map<String, String> byId = new LinkedHashMap<>();
        byId.put(TWEAK_ID, tweak());
        byId.put(FIX_ID, fix());
        byId.put(WRITE_ID, write());
        return byId::get;
    }

    static Function<String, String> registryOf(String... idsAndJson) {
        Map<String, String> byId = new LinkedHashMap<>();
        for (int i = 0; i < idsAndJson.length; i += 2) {
            byId.put(idsAndJson[i], idsAndJson[i + 1]);
        }
        return byId::get;
    }

    static List<String> ids() {
        return List.of(TWEAK_ID, FIX_ID, WRITE_ID);
    }
}
