package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.api.Crop;
import farmbots.core.FrameRecorder;
import farmbots.core.JsonOut;
import farmbots.core.Limits;
import java.util.List;

/** FrameRecorder: delta-encoded frames, the end keyframe, the frame and byte caps and the watch() caps (D9). */
final class FrameRecorderTests {
    private FrameRecorderTests() {
    }

    static void register(TestKit kit) {
        kit.test("drone: watch names are cut to 40 characters, and names equal in their first 40 count as one watch", () -> {
            Fixture fixture = Fixture.plot(4, 4);
            String shared = "a".repeat(Limits.MAX_WATCH_NAME_CHARS);
            fixture.drone.watch(shared + "X", 1);
            fixture.drone.watch(shared + "Y", 2);
            fixture.drone.scan();
            FrameRecorder.Recording recording = fixture.recorder.finish();
            String cut = shared.substring(0, Limits.MAX_WATCH_NAME_CHARS - 1) + (char) 0x2026;
            String end = recording.frames().get(recording.frames().size() - 1);
            check(end.contains("\"w\":{" + JsonOut.quote(cut) + ":2}"), "end frame: " + end);
            equal(0, recording.watchNamesDropped(), "dropped");
        });

        kit.test("frames: renders an action frame with its tile change", () -> {
            Fixture f = Fixture.plot(3, 3);
            f.drone.plant(Crop.WHEAT);
            List<String> frames = f.recorder.finish().frames();
            equal("{\"t\":2,\"a\":\"plant\",\"x\":0,\"y\":0,\"d\":{\"0,0\":{\"crop\":\"WHEAT\",\"plantedAt\":2,\"moisture\":0}},\"w\":{}}",
                    frames.get(0), "plant frame");
        });

        kit.test("frames: a watch change rides on the next frame, and an unchanged value is not repeated", () -> {
            Fixture f = Fixture.plot(4, 1);
            f.drone.watch("a", 1);
            f.drone.moveEast();
            f.drone.watch("a", 1);
            f.drone.moveEast();
            f.drone.watch("a", 2);
            f.drone.moveEast();
            List<String> frames = f.recorder.finish().frames();
            check(frames.get(0).endsWith("\"w\":{\"a\":1}}"), "frame 1: " + frames.get(0));
            check(frames.get(1).endsWith("\"w\":{}}"), "frame 2: " + frames.get(1));
            check(frames.get(2).endsWith("\"w\":{\"a\":2}}"), "frame 3: " + frames.get(2));
        });

        kit.test("frames: the end frame repeats every changed tile, in row order, and every watched value", () -> {
            Fixture f = Fixture.plot(3, 2);
            f.drone.moveSouth();
            f.drone.plant(Crop.CORN);
            f.drone.moveNorth();
            f.drone.moveEast();
            f.drone.plant(Crop.WHEAT);
            f.drone.watch("planted", 2);
            f.drone.watch("done", true);
            List<String> frames = f.recorder.finish().frames();
            equal("{\"t\":7,\"a\":\"end\",\"x\":1,\"y\":0,\"d\":{\"1,0\":{\"crop\":\"WHEAT\",\"plantedAt\":7,\"moisture\":0},"
                    + "\"0,1\":{\"crop\":\"CORN\",\"plantedAt\":3,\"moisture\":0}},\"w\":{\"planted\":2,\"done\":true},\"shelf\":null}",
                    frames.get(frames.size() - 1), "end frame: shelf last, null without a shelf (M1 step 6)");
        });

        kit.test("frames: keeps the first 4,999 frames plus the end frame and counts every attempted frame", () -> {
            Fixture f = Fixture.plot(1, 1);
            for (int i = 0; i < 6_000; i++) {
                f.drone.scan();
            }
            FrameRecorder.Recording recording = f.recorder.finish();
            equal(Limits.MAX_FRAMES, recording.frames().size(), "frames kept");
            equal(6_001, recording.frameCount(), "frames attempted");
            check(recording.truncated(), "truncated");
            equal("end", Fixture.kinds(recording.frames()).get(Limits.MAX_FRAMES - 1), "last frame");
        });

        kit.test("frames: stops storing frames before they pass the envelope's byte cap", () -> {
            Fixture f = Fixture.plot(1, 1);
            String value = "v".repeat(Limits.MAX_WATCH_VALUE_CHARS);
            for (int i = 0; i < 3_000; i++) {
                for (int k = 0; k < Limits.MAX_WATCH_NAMES; k++) {
                    f.drone.watch("name" + k, i + value);
                }
                f.drone.scan();
            }
            FrameRecorder.Recording recording = f.recorder.finish();
            long bytes = 0;
            for (String frame : recording.frames().subList(0, recording.frames().size() - 1)) {
                bytes += JsonOut.utf8Length(frame) + 1;
            }
            check(bytes <= Limits.MAX_ENVELOPE_BYTES, "stored frame bytes " + bytes);
            check(recording.frames().size() < Limits.MAX_FRAMES, "byte cap reached first: " + recording.frames().size());
            check(recording.truncated(), "truncated");
            equal(3_001, recording.frameCount(), "frames attempted");
        });

        kit.test("watch: at most 32 names; each later new name is ignored and counted once", () -> {
            Fixture f = Fixture.plot(1, 1);
            for (int round = 0; round < 3; round++) {
                for (int k = 0; k < 40; k++) {
                    f.drone.watch("n" + k, k);
                }
            }
            FrameRecorder.Recording recording = f.recorder.finish();
            equal(8, recording.watchNamesDropped(), "dropped names");
            String end = recording.frames().get(0);
            check(end.contains("\"n31\":31"), "32nd name kept: " + end);
            check(!end.contains("\"n32\""), "33rd name dropped: " + end);
        });

        kit.test("watch: the dropped-name count stops at 1,000", () -> {
            Fixture f = Fixture.plot(1, 1);
            for (int k = 0; k < Limits.MAX_WATCH_NAMES + 1_500; k++) {
                f.drone.watch("n" + k, k);
            }
            equal(Limits.MAX_DROPPED_WATCH_NAMES_COUNTED, f.recorder.finish().watchNamesDropped(), "dropped names");
        });

        kit.test("watch: String values are cut to 120 characters ending in an ellipsis; null is JSON null", () -> {
            Fixture f = Fixture.plot(1, 1);
            f.drone.watch("long", "x".repeat(500));
            f.drone.watch("exact", "y".repeat(120));
            f.drone.watch("none", (String) null);
            f.drone.watch("wide", "\uD840\uDC00".repeat(200));
            String end = f.recorder.finish().frames().get(0);
            check(end.contains("\"long\":\"" + "x".repeat(119) + "\u2026\""), "long value cut: " + end);
            check(end.contains("\"exact\":\"" + "y".repeat(120) + "\""), "120 characters kept whole");
            check(end.contains("\"none\":null"), "null value");
            check(end.contains("\"wide\":\"" + "\uD840\uDC00".repeat(119) + "\u2026\""), "cut on code points");
        });

        kit.test("watch: ints, doubles and booleans are JSON values; NaN and infinities become strings", () -> {
            Fixture f = Fixture.plot(1, 1);
            f.drone.watch("i", -7);
            f.drone.watch("d", 2.5);
            f.drone.watch("nan", Double.NaN);
            f.drone.watch("inf", Double.NEGATIVE_INFINITY);
            f.drone.watch("b", false);
            String end = f.recorder.finish().frames().get(0);
            check(end.endsWith("\"w\":{\"i\":-7,\"d\":2.5,\"nan\":\"NaN\",\"inf\":\"-Infinity\",\"b\":false},\"shelf\":null}"), "values: " + end);
        });

        kit.test("frames: snapshot() returns the frames so far plus an end frame, without finishing", () -> {
            Fixture f = Fixture.plot(4, 1);
            f.drone.moveEast();
            f.drone.moveEast();
            FrameRecorder.Recording snapshot = f.recorder.snapshot();
            equal(List.of("move", "move", "end"), Fixture.kinds(snapshot.frames()), "snapshot frames");
            equal(3, snapshot.frameCount(), "snapshot frame count");
            f.drone.moveEast();
            equal(List.of("move", "move", "move", "end"), Fixture.kinds(f.recorder.finish().frames()), "final frames");
        });

        kit.test("frames: after finish(), later actions and watches are ignored and snapshot() returns the finished recording", () -> {
            Fixture f = Fixture.plot(3, 1);
            f.drone.moveEast();
            FrameRecorder.Recording finished = f.recorder.finish();
            f.drone.moveEast();
            f.drone.watch("late", 1);
            check(f.recorder.finish() == finished, "finish() is idempotent");
            check(f.recorder.snapshot() == finished, "snapshot() after finish()");
            equal(List.of("move", "end"), Fixture.kinds(finished.frames()), "frames");
        });
    }
}
