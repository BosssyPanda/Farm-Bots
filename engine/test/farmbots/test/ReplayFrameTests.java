package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.api.Crop;
import farmbots.api.Direction;
import farmbots.api.Ledger;
import farmbots.api.Shelf;
import farmbots.cli.MiniJson;
import farmbots.core.Budget;
import farmbots.core.Envelope;
import farmbots.core.FarmWorld;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.PlayerProgram;
import farmbots.core.Plot;
import farmbots.core.RunSession;
import farmbots.core.Status;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * The replay a run part carries (M1 step 6): the start keyframe (the plot before the first action), the shelf
 * and ledger frames (compare, swap, probe) and the end frame's shelf, and the replay oracle: the start, any
 * stored prefix of the frames and the end frame give the run's end state, shelf order included. Every test
 * goes through a real RunSession and the envelope's JSON, as the browser reads it.
 */
final class ReplayFrameTests {
    private static final String HASH = "0123456789abcdef";

    private ReplayFrameTests() {
    }

    /** A recording session on the plot, with room for long runs. */
    static RunSession session(Plot plot, boolean recordFrames) {
        return new RunSession(new Budget(50_000, Limits.RUN_STEP_LIMIT), new OutputCap(1_024), plot, recordFrames);
    }

    /** Runs the program, seals the session and returns the envelope's JSON text and its parsed run part. */
    static Run run(RunSession session, PlayerProgram program) throws MiniJson.ParseException {
        RunSession.Outcome outcome = session.run(program);
        session.seal();
        String json = new String(new Envelope(outcome.status(), "r1", "o", List.of(), session.runPart(null), HASH, 1).toJson(), StandardCharsets.UTF_8);
        return new Run(outcome.status(), json, (Map<?, ?>) ((Map<?, ?>) MiniJson.parse(json)).get("run"));
    }

    record Run(Status status, String json, Map<?, ?> part) {
        List<?> frames() {
            return (List<?>) part.get("frames");
        }

        Map<?, ?> frame(int index) {
            return (Map<?, ?>) frames().get(index);
        }

        Map<?, ?> end() {
            return (Map<?, ?>) frames().get(frames().size() - 1);
        }

        Map<?, ?> start() {
            return (Map<?, ?>) part.get("start");
        }

        /** The frames' JSON texts, in order, as the envelope wrote them. */
        List<String> frameTexts() {
            int at = json.indexOf("\"frames\":[") + "\"frames\":[".length();
            List<String> texts = new ArrayList<>();
            int depth = 0;
            int begin = at;
            for (int i = at; i < json.length(); i++) {
                char c = json.charAt(i);
                if (c == '{') {
                    if (depth == 0) {
                        begin = i;
                    }
                    depth++;
                } else if (c == '}') {
                    depth--;
                    if (depth == 0) {
                        texts.add(json.substring(begin, i + 1));
                    }
                } else if (c == ']' && depth == 0) {
                    break;
                }
            }
            return texts;
        }
    }

    /** What a replay reaches: the non-empty tiles by "x,y", the drone, the shelf. */
    record State(Map<String, Object> tiles, Object x, Object y, Object shelf) {
    }

    /** Replays the start, then the frames in order: d entries set tiles (an empty state clears one), swaps reorder the shelf, the end frame sets it. */
    static State replay(Map<?, ?> start, List<?> frames) {
        Map<String, Object> tiles = new TreeMap<>();
        for (Map.Entry<?, ?> tile : ((Map<?, ?>) start.get("d")).entrySet()) {
            tiles.put((String) tile.getKey(), tile.getValue());
        }
        Object x = start.get("x");
        Object y = start.get("y");
        List<Object> shelf = start.get("shelf") == null ? null : new ArrayList<>((List<?>) start.get("shelf"));
        for (Object entry : frames) {
            Map<?, ?> frame = (Map<?, ?>) entry;
            for (Map.Entry<?, ?> tile : ((Map<?, ?>) frame.get("d")).entrySet()) {
                Map<?, ?> state = (Map<?, ?>) tile.getValue();
                boolean empty = "NONE".equals(state.get("crop")) && Long.valueOf(-1).equals(state.get("plantedAt")) && Long.valueOf(0).equals(state.get("moisture"));
                if (empty) {
                    tiles.remove((String) tile.getKey());
                } else {
                    tiles.put((String) tile.getKey(), state);
                }
            }
            x = frame.get("x");
            y = frame.get("y");
            if ("swap".equals(frame.get("a"))) {
                int i = ((Long) frame.get("i")).intValue();
                int j = ((Long) frame.get("j")).intValue();
                Object held = shelf.get(i);
                shelf.set(i, shelf.get(j));
                shelf.set(j, held);
            }
            if ("end".equals(frame.get("a"))) {
                shelf = frame.get("shelf") == null ? null : new ArrayList<>((List<?>) frame.get("shelf"));
            }
        }
        return new State(tiles, x, y, shelf);
    }

    /** The world's own end state, in the replay's terms. */
    static State world(RunSession session) {
        FarmWorld world = session.world();
        Map<String, Object> tiles = new TreeMap<>();
        for (int y = 0; y < world.rows(); y++) {
            for (int x = 0; x < world.columns(); x++) {
                if (world.cropAt(x, y) != Crop.NONE || world.moistureAt(x, y) != 0) {
                    Map<String, Object> state = new LinkedHashMap<>();
                    state.put("crop", world.cropAt(x, y).name());
                    state.put("plantedAt", (long) world.plantedAt(x, y));
                    state.put("moisture", (long) world.moistureAt(x, y));
                    tiles.put(x + "," + y, state);
                }
            }
        }
        List<Object> shelf = null;
        if (world.hasShelf()) {
            shelf = new ArrayList<>();
            for (int value : world.shelfValues()) {
                shelf.add((long) value);
            }
        }
        return new State(tiles, (long) session.drone().column(), (long) session.drone().row(), shelf);
    }

    /** Moves, a harvest of a ripe crop, plants, compares, swaps, a probe, a watch and a scan on a plot with a shelf and a ledger. */
    static final PlayerProgram MIXED = (drone, farm) -> {
        Shelf shelf = farm.shelf();
        Ledger ledger = farm.ledger();
        drone.move(Direction.EAST);
        drone.harvest();
        drone.plant(Crop.CORN);
        shelf.compare(0, 1);
        shelf.swap(0, 1);
        ledger.probe(2);
        drone.moveSouth();
        drone.plant(Crop.WHEAT);
        shelf.swap(2, 3);
        drone.watch("n", 3);
        drone.scan();
    };

    static Plot mixedPlot() {
        return Plot.of(4, 3).withCrop(1, 0, Crop.WHEAT, -Crop.WHEAT.growTicks()).withMoisture(3, 2, 2).withShelf(7, 2, 9, 4).withLedger(1, 5, 8);
    }

    static void register(TestKit kit) {
        kit.test("replay: a run part starts with the start keyframe; a free plot starts as 12x8, drone at (0, 0), no tiles, no shelf, no ledger", () -> {
            Run run = run(new RunSession(new Budget(5_000, 1_000), new OutputCap(64), Limits.FREE_PLOT_WIDTH, Limits.FREE_PLOT_HEIGHT),
                    (drone, farm) -> drone.moveEast());
            check(run.json().contains("\"run\":{\"start\":{\"width\":12,\"height\":8,\"x\":0,\"y\":0,\"d\":{},\"shelf\":null,\"ledger\":null},\"frames\":["),
                    "start first in the run part: " + run.json());
            equal(List.of("start", "frames", "frameCount", "framesTruncated", "ticks", "ops", "tickLimit", "stdout", "stdoutTruncated", "runtimeError",
                    "watchNamesDropped", "call", "wrongTiles"), List.copyOf(run.part().keySet()), "run part keys");
        });

        kit.test("replay: the start keyframe lists every tile that is not empty at tick 0 in row order (negative plantedAt, moisture alone), the shelf and the ledger", () -> {
            Plot plot = Plot.of(3, 2).withCrop(2, 0, Crop.WHEAT, -4).withCrop(0, 1, Crop.CORN, 0).withMoisture(1, 1, 5).withShelf(4, 1).withLedger(1, 3);
            Run run = run(session(plot, true), (drone, farm) -> drone.scan());
            check(run.json().contains("\"start\":{\"width\":3,\"height\":2,\"x\":0,\"y\":0,\"d\":{\"2,0\":{\"crop\":\"WHEAT\",\"plantedAt\":-4,\"moisture\":0},"
                    + "\"0,1\":{\"crop\":\"CORN\",\"plantedAt\":0,\"moisture\":0},\"1,1\":{\"crop\":\"NONE\",\"plantedAt\":-1,\"moisture\":5}},"
                    + "\"shelf\":[4,1],\"ledger\":[1,3]},"), "start: " + run.json());
        });

        kit.test("shelf frames: compare and swap each record {t,a,x,y,i,j,d,w} once done, at the tick after their cost, the drone where it is", () -> {
            Run run = run(session(Plot.of(3, 2).withShelf(5, 3, 9), true), (drone, farm) -> {
                drone.moveEast();
                farm.shelf().compare(0, 1);
                farm.shelf().swap(0, 1);
            });
            List<String> texts = run.frameTexts();
            equal("{\"t\":2,\"a\":\"compare\",\"x\":1,\"y\":0,\"i\":0,\"j\":1,\"d\":{},\"w\":{}}", texts.get(1), "compare frame");
            equal("{\"t\":3,\"a\":\"swap\",\"x\":1,\"y\":0,\"i\":0,\"j\":1,\"d\":{},\"w\":{}}", texts.get(2), "swap frame");
            equal(4, texts.size(), "move, compare, swap, end");
        });

        kit.test("ledger frames: a probe records {t,a,x,y,i,d,w} once done, at the tick after its cost", () -> {
            Run run = run(session(Plot.of(2, 2).withLedger(2, 4, 6), true), (drone, farm) -> farm.ledger().probe(2));
            equal("{\"t\":1,\"a\":\"probe\",\"x\":0,\"y\":0,\"i\":2,\"d\":{},\"w\":{}}", run.frameTexts().get(0), "probe frame");
        });

        kit.test("shelf and ledger frames: a refused call and size() record nothing and cost nothing", () -> {
            Run run = run(session(Plot.of(2, 2).withShelf(5, 3).withLedger(1, 2), true), (drone, farm) -> {
                try {
                    farm.shelf().compare(0, 9);
                } catch (IllegalArgumentException refused) {
                    // refused before anything is paid
                }
                try {
                    farm.shelf().swap(-1, 0);
                } catch (IllegalArgumentException refused) {
                    // refused
                }
                try {
                    farm.ledger().probe(2);
                } catch (IllegalArgumentException refused) {
                    // refused
                }
                farm.shelf().size();
                farm.ledger().size();
            });
            equal(List.of("end"), RunCommandTests.kinds(Map.of("run", run.part())), "only the end frame");
            equal(1L, run.part().get("frameCount"), "frame count");
            equal(0L, run.part().get("ticks"), "ticks");
        });

        kit.test("shelf frames: pending watch changes ride on a shelf frame", () -> {
            Run run = run(session(Plot.of(2, 2).withShelf(5, 3), true), (drone, farm) -> {
                drone.watch("k", 1);
                farm.shelf().compare(0, 1);
            });
            equal("{\"t\":1,\"a\":\"compare\",\"x\":0,\"y\":0,\"i\":0,\"j\":1,\"d\":{},\"w\":{\"k\":1}}", run.frameTexts().get(0), "compare frame with the watch");
        });

        kit.test("end frame: its last key is the shelf's final order after the swaps; null without a shelf", () -> {
            Run swapped = run(session(Plot.of(2, 2).withShelf(5, 3, 9), true), (drone, farm) -> {
                farm.shelf().swap(0, 1);
                farm.shelf().swap(1, 2);
            });
            String end = swapped.frameTexts().get(2);
            check(end.startsWith("{\"t\":2,\"a\":\"end\",") && end.endsWith(",\"w\":{},\"shelf\":[3,9,5]}"), "end frame: " + end);
            Run none = run(session(Plot.of(2, 2), true), (drone, farm) -> drone.moveEast());
            check(none.frameTexts().get(1).endsWith(",\"shelf\":null}"), "no shelf: " + none.frameTexts().get(1));
        });

        kit.test("end frame: its t equals the run's ticks when shelf and ledger operations come last", () -> {
            Run run = run(session(Plot.of(2, 2).withShelf(5, 3).withLedger(4), true), (drone, farm) -> {
                drone.moveEast();
                farm.shelf().swap(0, 1);
                farm.ledger().probe(0);
            });
            equal(run.part().get("ticks"), run.end().get("t"), "end t equals ticks");
            equal(3L, run.part().get("ticks"), "ticks");
        });

        kit.test("shelf frames: past the frame cap the prefix is kept with the end frame, which still has the final shelf", () -> {
            Run run = run(session(Plot.of(1, 1).withShelf(2, 1), true), (drone, farm) -> {
                for (int k = 0; k < 6_001; k++) {
                    farm.shelf().swap(0, 1);
                }
            });
            equal(Limits.MAX_FRAMES, run.frames().size(), "frames kept");
            equal(6_002L, run.part().get("frameCount"), "every frame counted");
            equal(true, run.part().get("framesTruncated"), "truncated");
            equal(List.of(1L, 2L), run.end().get("shelf"), "the end frame's shelf after an odd number of swaps");
        });

        kit.test("shelf and ledger frames: a session that stores no frames counts them and still tracks the shelf", () -> {
            Run run = run(session(Plot.of(2, 2).withShelf(5, 3).withLedger(7), false), (drone, farm) -> {
                farm.shelf().compare(0, 1);
                farm.shelf().swap(0, 1);
                farm.ledger().probe(0);
            });
            equal(List.of("end"), RunCommandTests.kinds(Map.of("run", run.part())), "no stored frames");
            equal(4L, run.part().get("frameCount"), "three operations and the end frame");
            equal(List.of(3L, 5L), run.end().get("shelf"), "the end frame's shelf");
        });

        kit.test("replay oracle: the start, any stored prefix of the frames and the end frame give the world's end state, shelf included", () -> {
            RunSession session = session(mixedPlot(), true);
            Run run = run(session, MIXED);
            equal(Status.OK, run.status(), "status");
            List<?> frames = run.frames();
            State expected = world(session);
            equal(expected, replay(run.start(), frames), "the full replay");
            for (int kept = 0; kept < frames.size() - 1; kept++) {
                List<Object> prefix = new ArrayList<>(frames.subList(0, kept));
                prefix.add(frames.get(frames.size() - 1));
                equal(expected, replay(run.start(), prefix), "start + " + kept + " frames + end");
            }
            equal(List.of("move", "harvest", "plant", "compare", "swap", "probe", "move", "plant", "swap", "scan", "end"),
                    RunCommandTests.kinds(Map.of("run", run.part())), "frames");
            equal(run.part().get("ticks"), run.end().get("t"), "end t equals ticks");
        });

        kit.test("envelope: the start keyframe counts toward the 2,000,000-byte cap; frames give way and the start stays whole", () -> {
            int[] items = new int[128_000];
            for (int k = 0; k < items.length; k++) {
                items[k] = 100_000 + k;
            }
            Run run = run(session(Plot.of(1, 1).withShelf(items), true), (drone, farm) -> {
                for (int k = 0; k < Limits.MAX_FRAMES; k++) {
                    drone.scan();
                }
            });
            int bytes = run.json().getBytes(StandardCharsets.UTF_8).length;
            check(bytes <= Limits.MAX_ENVELOPE_BYTES, "envelope bytes " + bytes);
            equal(true, run.part().get("framesTruncated"), "frames gave way");
            equal(items.length, ((List<?>) run.start().get("shelf")).size(), "the start keeps the whole shelf");
            check(run.frames().size() > 1, "a prefix of frames still fits: " + run.frames().size());
        });
    }
}
