package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.api.Crop;
import farmbots.core.Diagnostic;
import farmbots.core.Envelope;
import farmbots.core.FrameRecorder;
import farmbots.core.JsonOut;
import farmbots.core.Limits;
import farmbots.core.Status;
import farmbots.harness.Verdict;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** Envelope v2: field order, the run section, the diagnostics cap and the 2 MB cap (blueprint "Envelope v2"). */
final class EnvelopeTests {
    private static final String HASH = "0123456789abcdef";

    private EnvelopeTests() {
    }

    static String text(Envelope envelope) {
        return new String(envelope.toJson(), StandardCharsets.UTF_8);
    }

    /** The start keyframe of an empty 1 x 1 plot (M1 step 6). */
    static final String START = "{\"width\":1,\"height\":1,\"x\":0,\"y\":0,\"d\":{},\"shelf\":null,\"ledger\":null}";

    /** frames 0..count-1 of about padChars bytes each, then an end frame of about endPadChars bytes, after the start keyframe. */
    static FrameRecorder.Recording recording(int count, int padChars, int endPadChars) {
        return recording(START, count, padChars, endPadChars);
    }

    /** As above, with this start keyframe. */
    static FrameRecorder.Recording recording(String start, int count, int padChars, int endPadChars) {
        List<String> frames = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            frames.add("{\"t\":" + i + ",\"a\":\"scan\",\"x\":0,\"y\":0,\"d\":{},\"w\":{\"pad\":\"" + "p".repeat(padChars) + "\"}}");
        }
        frames.add("{\"t\":" + count + ",\"a\":\"end\",\"x\":0,\"y\":0,\"d\":{},\"w\":{\"pad\":\"" + "e".repeat(endPadChars) + "\"},\"shelf\":null}");
        return new FrameRecorder.Recording(start, frames, count + 1, false, 0);
    }

    static String framesArray(String json) {
        int start = json.indexOf("\"frames\":") + "\"frames\":".length();
        int end = json.indexOf(",\"frameCount\":");
        return json.substring(start, end);
    }

    static void register(TestKit kit) {
        kit.test("envelope: a compile error has the v2 keys in order and a null run", () -> {
            Diagnostic error = new Diagnostic("compiler.err.expected", "Strategy.java", 1, 3, 1, 3, "';' expected", null, null);
            String json = text(new Envelope(Status.COMPILE_ERROR, "r1", "free-plot", List.of(error), null, HASH, 12));
            equal("{\"v\":2,\"runId\":\"r1\",\"objectiveId\":\"free-plot\",\"status\":\"compile_error\",\"diagnostics\":[" + error.json()
                    + "],\"run\":null,\"verdict\":null,\"meta\":{\"engineHash\":\"" + HASH + "\",\"elapsedMs\":12,\"frameBytes\":0}}", json, "envelope");
        });

        kit.test("envelope: a drill envelope has no run and carries the verdict's JSON in its place, after run and before meta", () -> {
            Verdict verdict = new Verdict(false, List.of(new Verdict.CheckVerdict("completes", true, null),
                    new Verdict.CheckVerdict("sorted", false, "Not sorted. For the shelf [2, 1] the shelf ended as [2, 1].")), 42L, HASH,
                    new Verdict.Ops(3, 1, 0), new Verdict.Cases(19, 20));
            String json = text(new Envelope(Status.OK, "r1", "fixture-shelf-sort", List.of(), null, verdict.toJson(), HASH, 7));
            equal("{\"v\":2,\"runId\":\"r1\",\"objectiveId\":\"fixture-shelf-sort\",\"status\":\"ok\",\"diagnostics\":[],\"run\":null,"
                    + "\"verdict\":{\"passed\":false,\"checks\":[{\"id\":\"completes\",\"passed\":true,\"message\":null},{\"id\":\"sorted\","
                    + "\"passed\":false,\"message\":\"Not sorted. For the shelf [2, 1] the shelf ended as [2, 1].\"}],\"seed\":42,\"codeHash\":\""
                    + HASH + "\",\"ops\":{\"compares\":3,\"swaps\":1,\"probes\":0},\"cases\":{\"passed\":19,\"total\":20}},\"meta\":{\"engineHash\":\""
                    + HASH + "\",\"elapsedMs\":7,\"frameBytes\":0}}", json, "envelope");
        });

        kit.test("verdict: cases runs from 0 to total, and a verdict passes exactly when every case passed", () -> {
            List<Verdict.CheckVerdict> passing = List.of(new Verdict.CheckVerdict("completes", true, null));
            List<Verdict.CheckVerdict> failing = List.of(new Verdict.CheckVerdict("completes", false, "Too slow. For case 0 it ran on."));
            Verdict.Ops none = new Verdict.Ops(0, 0, 0);
            thrown(IllegalArgumentException.class, () -> new Verdict.Cases(-1, 10));
            thrown(IllegalArgumentException.class, () -> new Verdict.Cases(11, 10));
            thrown(IllegalArgumentException.class, () -> new Verdict.Cases(0, 0));
            thrown(IllegalArgumentException.class, () -> new Verdict(true, passing, 1L, HASH, none, new Verdict.Cases(9, 10)));
            thrown(IllegalArgumentException.class, () -> new Verdict(false, failing, 1L, HASH, none, new Verdict.Cases(10, 10)));
            thrown(NullPointerException.class, () -> new Verdict(false, failing, 1L, HASH, none, null));
            equal(new Verdict.Cases(10, 10), new Verdict(true, passing, 1L, HASH, none, new Verdict.Cases(10, 10)).cases(), "a passing verdict");
        });

        kit.test("envelope: an infra error before the request was read has null ids", () -> {
            String json = text(new Envelope(Status.INFRA_ERROR, null, null, List.of(Diagnostic.engine("infra-request", "bad")), null, HASH, 1));
            check(json.startsWith("{\"v\":2,\"runId\":null,\"objectiveId\":null,\"status\":\"infra_error\","), "json: " + json);
        });

        kit.test("envelope: the run section carries the recording, the limits, the output and the runtime error", () -> {
            Fixture f = Fixture.plot(3, 1);
            f.drone.moveEast();
            Envelope.RunPart run = new Envelope.RunPart(f.recorder.finish(), f.budget.ticks(), 5_000, "hi\n", false,
                    new Envelope.RuntimeError("ArithmeticException", "/ by zero", "Strategy.java", 3));
            String json = text(new Envelope(Status.RUNTIME_ERROR, "r1", "free-plot", List.of(), run, HASH, 40));
            String frames = framesArray(json);
            check(json.contains("\"run\":{\"start\":{\"width\":3,\"height\":1,\"x\":0,\"y\":0,\"d\":{},\"shelf\":null,\"ledger\":null},"
                    + "\"frames\":" + frames + ",\"frameCount\":2,\"framesTruncated\":false,\"ticks\":1,"
                    + "\"ops\":{\"compares\":0,\"swaps\":0,\"probes\":0},\"tickLimit\":5000,"
                    + "\"stdout\":\"hi\\n\",\"stdoutTruncated\":false,\"runtimeError\":{\"type\":\"ArithmeticException\",\"message\":\"/ by zero\","
                    + "\"file\":\"Strategy.java\",\"line\":3},\"watchNamesDropped\":0,\"call\":null,\"wrongTiles\":null},\"verdict\":null,"), "run section: " + json);
            check(json.endsWith("\"frameBytes\":" + JsonOut.utf8Length(frames) + "}}"), "frameBytes: " + json);
        });

        kit.test("envelope: run.ops is written after ticks, encoded like the verdict's ops", () -> {
            Envelope.RunPart counted = new Envelope.RunPart(recording(0, 1, 1), 7, 5_000, "", false, null).withOps(new Envelope.Ops(3, 2, 1));
            check(text(new Envelope(Status.OK, "r", "o", List.of(), counted, HASH, 1))
                    .contains("\"ticks\":7,\"ops\":{\"compares\":3,\"swaps\":2,\"probes\":1},\"tickLimit\":5000,"), "ops written");
            check(counted.withCall(null).ops().equals(new Envelope.Ops(3, 2, 1)), "withCall keeps ops");
        });

        kit.test("envelope: the run's call is written after watchNamesDropped, its arguments in order, then returned and expected, null as null", () -> {
            Envelope.RunPart plain = new Envelope.RunPart(recording(0, 1, 1), 0, 5_000, "", false, null);
            Envelope.RunPart returned = plain.withCall(new Envelope.VisibleCall("find", List.of("ledger", "\"a\\\"\""), "-1", "2"));
            check(text(new Envelope(Status.OK, "r", "o", List.of(), returned, HASH, 1))
                    .contains("\"watchNamesDropped\":0,\"call\":{\"method\":\"find\",\"args\":[\"ledger\",\"\\\"a\\\\\\\"\\\"\"],\"returned\":\"-1\",\"expected\":\"2\"},\"wrongTiles\":null},"),
                    "returned call");
            Envelope.RunPart threw = plain.withCall(new Envelope.VisibleCall("f", List.of(), null, null));
            check(text(new Envelope(Status.OK, "r", "o", List.of(), threw, HASH, 1)).contains("\"call\":{\"method\":\"f\",\"args\":[],\"returned\":null,\"expected\":null},\"wrongTiles\":null},"),
                    "null return and no expected value");
        });

        kit.test("envelope: the run's wrongTiles come after call: x, y, then the goal's crop name (NONE for an empty tile), in the order given", () -> {
            Envelope.RunPart plain = new Envelope.RunPart(recording(0, 1, 1), 0, 5_000, "", false, null);
            Envelope.RunPart wrong = plain.withWrongTiles(List.of(new Envelope.WrongTile(3, 0, Crop.WHEAT), new Envelope.WrongTile(0, 2, Crop.NONE)));
            check(text(new Envelope(Status.OK, "r", "o", List.of(), wrong, HASH, 1))
                    .contains("\"call\":null,\"wrongTiles\":[{\"x\":3,\"y\":0,\"crop\":\"WHEAT\"},{\"x\":0,\"y\":2,\"crop\":\"NONE\"}]},"), "wrong tiles written");
            check(wrong.withCall(null).wrongTiles().size() == 2 && wrong.withOps(new Envelope.Ops(1, 1, 1)).wrongTiles().size() == 2, "withCall and withOps keep them");
        });

        kit.test("envelope: a runtime error without a player line has file and line null; no runtime error is null", () -> {
            Envelope.RunPart withoutLine = new Envelope.RunPart(recording(0, 1, 1), 0, 5_000, "", false,
                    new Envelope.RuntimeError("StackOverflowError", "", null, null));
            check(text(new Envelope(Status.RUNTIME_ERROR, "r", "o", List.of(), withoutLine, HASH, 1)).contains("\"file\":null,\"line\":null}"), "null file and line");
            Envelope.RunPart clean = new Envelope.RunPart(recording(0, 1, 1), 0, 5_000, "", true, null);
            check(text(new Envelope(Status.OK, "r", "o", List.of(), clean, HASH, 1)).contains("\"stdoutTruncated\":true,\"runtimeError\":null,"), "null error");
        });

        kit.test("envelope: keeps at most 50 diagnostics", () -> {
            List<Diagnostic> many = new ArrayList<>();
            for (int i = 0; i < 80; i++) {
                many.add(Diagnostic.engine("d" + i, "m"));
            }
            Envelope envelope = new Envelope(Status.COMPILE_ERROR, "r", "o", many, null, HASH, 1);
            equal(Limits.MAX_DIAGNOSTICS, envelope.diagnostics().size(), "diagnostics");
            check(text(envelope).contains("\"code\":\"d49\"") && !text(envelope).contains("\"code\":\"d50\""), "first 50 kept");
        });

        kit.test("envelope: drops frames from the end of the prefix to fit 2,000,000 bytes and keeps the end frame", () -> {
            FrameRecorder.Recording big = recording(Limits.MAX_FRAMES - 1, 1_000, 500);
            Envelope.RunPart run = new Envelope.RunPart(big, 0, 5_000, "", false, null);
            byte[] bytes = new Envelope(Status.OK, "r", "o", List.of(), run, HASH, 1).toJson();
            check(bytes.length <= Limits.MAX_ENVELOPE_BYTES, "envelope bytes " + bytes.length);
            String json = new String(bytes, StandardCharsets.UTF_8);
            check(json.contains("\"framesTruncated\":true"), "framesTruncated");
            check(json.contains("\"frameCount\":5000"), "frameCount counts every frame");
            String frames = framesArray(json);
            check(frames.endsWith("e\"},\"shelf\":null}]") && frames.contains("\"a\":\"end\""), "end frame kept");
            int kept = frames.split("\"a\":\"scan\"", -1).length - 1;
            check(kept > 1_000 && kept < Limits.MAX_FRAMES - 1, "kept a prefix of " + kept);
            check(frames.contains("{\"t\":" + (kept - 1) + ",\"a\":\"scan\"") && !frames.contains("{\"t\":" + kept + ",\"a\":\"scan\""),
                    "the kept frames are a prefix");
            int nextFrame = JsonOut.utf8Length(big.frames().get(kept)) + 1;
            check(bytes.length + nextFrame > Limits.MAX_ENVELOPE_BYTES, "no room for one more frame");
            check(json.endsWith("\"frameBytes\":" + JsonOut.utf8Length(frames) + "}}"), "frameBytes");
        });

        kit.test("envelope: an end frame that cannot fit leaves frames [] and flags truncation", () -> {
            FrameRecorder.Recording huge = recording(3, 10, Limits.MAX_ENVELOPE_BYTES);
            String json = text(new Envelope(Status.OK, "r", "o", List.of(), new Envelope.RunPart(huge, 0, 5_000, "", false, null), HASH, 1));
            check(json.contains("\"run\":{\"start\":" + START + ",\"frames\":[],\"frameCount\":4,\"framesTruncated\":true,"), "json: " + json.substring(0, 200));
            check(json.endsWith("\"frameBytes\":2}}"), "frameBytes of []");
        });

        kit.test("envelope: the start keyframe comes first in the run part and counts toward the cap; frames give way to it", () -> {
            StringBuilder shelf = new StringBuilder();
            for (int i = 0; i < 100_000; i++) {
                shelf.append(i == 0 ? "" : ",").append(1_000_000 + i);
            }
            String start = "{\"width\":1,\"height\":1,\"x\":0,\"y\":0,\"d\":{},\"shelf\":[" + shelf + "],\"ledger\":null}";
            FrameRecorder.Recording withStart = recording(start, Limits.MAX_FRAMES - 1, 300, 10);
            byte[] bytes = new Envelope(Status.OK, "r", "o", List.of(), new Envelope.RunPart(withStart, 0, 5_000, "", false, null), HASH, 1).toJson();
            check(bytes.length <= Limits.MAX_ENVELOPE_BYTES, "envelope bytes " + bytes.length);
            String json = new String(bytes, StandardCharsets.UTF_8);
            check(json.contains("\"run\":{\"start\":" + start + ",\"frames\":["), "the start keyframe whole and first");
            int withStartKept = framesArray(json).split("\"a\":\"scan\"", -1).length - 1;
            String plain = text(new Envelope(Status.OK, "r", "o", List.of(), new Envelope.RunPart(recording(Limits.MAX_FRAMES - 1, 300, 10), 0, 5_000, "", false,
                    null), HASH, 1));
            int plainKept = framesArray(plain).split("\"a\":\"scan\"", -1).length - 1;
            check(withStartKept < plainKept, "the start's bytes cost frames: " + withStartKept + " kept with it, " + plainKept + " without");
            check(json.contains("\"framesTruncated\":true"), "truncated");
        });

        kit.test("envelope: refuses an envelope whose fixed parts alone pass the cap", () -> {
            String hugeId = "r".repeat(Limits.MAX_ENVELOPE_BYTES);
            thrown(IllegalStateException.class, () -> new Envelope(Status.OK, hugeId, "o", List.of(), null, HASH, 1).toJson());
        });
    }
}
