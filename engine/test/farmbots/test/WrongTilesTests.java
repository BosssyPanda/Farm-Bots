package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.api.Crop;
import farmbots.cli.RunCommand;
import farmbots.core.Clock;
import farmbots.content.Content;
import farmbots.core.Envelope;
import farmbots.core.Limits;
import farmbots.harness.Case;
import farmbots.harness.ObjectiveSpec;
import farmbots.verify.Wrapper;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/**
 * run.wrongTiles (U-6, "a wrong run that helps"): the tiles of the visible field that ended other than the goal says,
 * each with the crop the goal has there (NONE: it should be empty), at most {@link Limits#MAX_WRONG_TILES}, from the
 * visible case only and never a hidden one; null when nothing differs or the objective names no single right field.
 */
final class WrongTilesTests {
    private static final String SWEEP = "sweep-the-field";
    private static final String SPROUT = "first-sprout";
    private static final String BODY = Wrapper.STRATEGY_BODY.wire();

    private WrongTilesTests() {
    }

    private static Map<?, ?> run(String id, String body) throws Exception {
        Path path = Files.createTempFile("farmbots-wrong-tiles-", ".json");
        try {
            Files.writeString(path, ObjectiveRunTests.request("run-wrong-1", id, BODY, body), StandardCharsets.UTF_8);
            return RunCommandTests.execute(path.toString(), out -> out, (sink, errors, halter) -> new RunCommand(Clock.SYSTEM, RunCommandTests.STARTED_NOW,
                    sink, errors, halter, 6_000, 250, Content::runGate, Content.registry(), Map.of())).envelope();
        } finally {
            Files.deleteIfExists(path);
        }
    }

    private static Object tiles(Map<?, ?> envelope) {
        Map<?, ?> run = (Map<?, ?>) envelope.get("run");
        check(run != null, "no run part: " + envelope.get("status") + " " + envelope.get("diagnostics"));
        check(run.containsKey("wrongTiles"), "the run's wrongTiles key is always written");
        return run.get("wrongTiles");
    }

    static void register(TestKit kit) {
        kit.test("wrong tiles: a challenge run that plants nothing lists every tile the goal fills, in reading order, with the goal's crop", () -> {
            Map<?, ?> envelope = run(SPROUT, "");
            List<?> tiles = (List<?>) tiles(envelope);
            equal(List.of(Map.of("x", 1L, "y", 0L, "crop", "WHEAT"), Map.of("x", 2L, "y", 0L, "crop", "WHEAT"), Map.of("x", 3L, "y", 0L, "crop", "WHEAT")), tiles,
                    "the 3 targets");
            equal(List.of("x", "y", "crop"), List.copyOf(((Map<?, ?>) tiles.get(0)).keySet()), "keys, in order");
            equal(false, ((Map<?, ?>) envelope.get("verdict")).get("passed"), "the run failed");
        });

        kit.test("wrong tiles: a field with more wrong tiles than the cap lists the first 24 in reading order", () -> {
            Map<?, ?> envelope = run("the-long-rows", "for (int i = 0; i < 1; i++) {\n    drone.plant(Crop.CORN);\n}\n");
            Case visible = ObjectiveRunTests.visible(Content.registry().get("the-long-rows"));
            List<?> tiles = (List<?>) tiles(envelope);
            equal(Math.min(visible.plot().width(), Limits.MAX_WRONG_TILES), tiles.size(), "row 0 is the wrong part, capped at 24");
            equal(Map.of("x", 0L, "y", 0L, "crop", "WHEAT"), tiles.get(0), "the first tile");
        });

        kit.test("wrong tiles: a tile that should stay empty is listed as NONE", () -> {
            Map<?, ?> envelope = run(SPROUT, "drone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop.WHEAT);\n"
                    + "drone.moveEast();\ndrone.plant(Crop.WHEAT);\n");
            List<?> tiles = (List<?>) tiles(envelope);
            check(tiles != null, "a wrong field has wrong tiles");
            equal(List.of(Map.of("x", 0L, "y", 0L, "crop", "NONE")), tiles, "only (0, 0) was planted and should stay empty");
        });

        kit.test("wrong tiles: a passing run has null, and so has a failing run whose visible field is right but a hidden one is not", () -> {
            String solution = "int width = farm.width();\nint height = farm.height();\nfor (int y = 0; y < height; y++) {\n"
                    + "    for (int x = 0; x < width; x++) {\n        drone.plant(Crop.WHEAT);\n        if (x < width - 1) {\n            drone.moveEast();\n        }\n    }\n"
                    + "    for (int back = 1; back < width; back++) {\n        drone.moveWest();\n    }\n    if (y < height - 1) {\n        drone.moveSouth();\n    }\n}\n";
            Map<?, ?> passed = run(SWEEP, solution);
            equal(true, ((Map<?, ?>) passed.get("verdict")).get("passed"), "the reference passes: " + passed.get("verdict"));
            equal(null, tiles(passed), "a passing run");
            Case visible = ObjectiveRunTests.visible(Content.registry().get(SWEEP));
            String hardcoded = solution.replace("farm.width()", Integer.toString(visible.plot().width())).replace("farm.height()", Integer.toString(visible.plot().height()));
            Map<?, ?> other = run(SWEEP, hardcoded);
            check(other.get("verdict") != null, "no verdict: " + other.get("status") + " " + other.get("diagnostics"));
            equal(false, ((Map<?, ?>) other.get("verdict")).get("passed"), "the hidden fields fail the hard-coded program: " + other.get("verdict"));
            equal(null, tiles(other), "no hidden test leaks: the visible field is right, so there is nothing to say");
        });

        kit.test("wrong tiles: an objective whose checks name no single right field has null", () -> {
            ObjectiveSpec spec = Content.registry().get("field-grader");
            equal(null, spec.expectedField(ObjectiveRunTests.visible(spec)), "field-grader names no field");
            Map<?, ?> envelope = run("field-grader", "");
            equal(null, tiles(envelope), "the run");
        });

        kit.test("wrong tiles: a lesson step names the tiles that differ from the reference's field; a pass has null", () -> {
            Map<?, ?> wrong = DrillCommandTests.envelope(DrillCommandTests.body(StepFixtures.TWEAK_ID, DrillCommandTests.tweak("CORN")));
            List<?> tiles = (List<?>) tiles(wrong);
            check(tiles != null && !tiles.isEmpty(), "a wrong tweak lists tiles: " + tiles);
            equal(Map.of("x", 1L, "y", 0L, "crop", "WHEAT"), tiles.get(0), "(1, 0) should hold wheat");
            equal(null, tiles(DrillCommandTests.envelope(DrillCommandTests.body(StepFixtures.TWEAK_ID, DrillCommandTests.tweak("WHEAT")))), "the right tweak");
        });

        kit.test("wrong tiles: the envelope writes at most 24, and the part refuses an empty or longer list", () -> {
            List<Envelope.WrongTile> many = new java.util.ArrayList<>();
            for (int i = 0; i < Limits.MAX_WRONG_TILES; i++) {
                many.add(new Envelope.WrongTile(i, 0, Crop.CORN));
            }
            Envelope.RunPart plain = new Envelope.RunPart(EnvelopeTests.recording(0, 1, 1), 0, 5_000, "", false, null);
            equal(null, plain.withWrongTiles(List.of()).wrongTiles(), "an empty list is null");
            equal(24, plain.withWrongTiles(many).wrongTiles().size(), "24 are kept");
            many.add(new Envelope.WrongTile(24, 0, Crop.CORN));
            thrown(IllegalArgumentException.class, () -> plain.withWrongTiles(many));
        });
    }
}
