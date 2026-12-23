package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.api.Crop;
import farmbots.api.Direction;
import farmbots.api.Drone;
import farmbots.api.Farm;
import farmbots.api.Ledger;
import farmbots.api.Shelf;
import farmbots.core.ApiMethod;
import farmbots.core.Budget;
import farmbots.core.Limits;
import farmbots.core.LoopRange;
import farmbots.core.OutputCap;
import farmbots.core.Plot;
import farmbots.core.RunSession;
import farmbots.core.StackProbe;
import farmbots.harness.Check;
import farmbots.harness.CaseState;
import farmbots.harness.SpecError;
import farmbots.verify.Wrapper;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Function;

/**
 * Runtime evidence for loops (rule R3, M1 step 5a): the Gate's structure facts list every loop with its
 * class, method, lines and depth; the hidden harness's StackProbe keys each sampled engine call by the API
 * method the player called and buckets it by the loop depth around the call (summed over player frames).
 * A loop that exists but holds no work, or sits in a branch that never runs, adds no depth.
 *
 * <p>Sampling (fix round 1 item 8): every call of an API method the objective declares (ObjectiveSpec.sampledApis)
 * is sampled, so its counts are exact; other calls keep the old policy (the first Limits.PROBE_EVERY_STEP_UNTIL,
 * then every PROBE_INTERVAL-th), and a check may not read their counts.
 */
final class LoopEvidenceTests {
    private static final Check ALWAYS = new Check("always", "Always", (state, result) -> result.pass());

    private LoopEvidenceTests() {
    }

    /** Runs the program on the ad hoc objective that declares sampled, and returns what read took from case 0. */
    private static <T> T firstCase(Wrapper wrapper, String source, Set<String> sampled, Function<CaseState, T> read) {
        AtomicReference<T> seen = new AtomicReference<>();
        Check capture = new Check("capture", "Capture", (state, result) -> {
            seen.compareAndSet(null, read.apply(state));
            result.pass();
        });
        HarnessRuns.run(AdHocSpec.of(capture).withSampledApis(sampled), wrapper, source, HarnessRuns.SEED);
        return seen.get();
    }

    /** A probe that counts its samples. */
    private static Budget counting(AtomicInteger samples, long alwaysSampled) {
        return new Budget(10, 10_000, samples::incrementAndGet, alwaysSampled);
    }

    static void register(TestKit kit) {
        kit.test("loop range: holds a frame of its class and method on its lines; refuses line 0, a last line before the first and depth 0", () -> {
            LoopRange loop = new LoopRange("Strategy", "run", 3, 7, 1);
            check(loop.holds("Strategy", "run", 3) && loop.holds("Strategy", "run", 7), "its first and last lines");
            check(!loop.holds("Strategy", "run", 2) && !loop.holds("Strategy", "run", 8), "lines outside");
            check(!loop.holds("Strategy", "plantRow", 5) && !loop.holds("Helper", "run", 5), "another method or class");
            thrown(IllegalArgumentException.class, () -> new LoopRange("Strategy", "run", 0, 7, 1));
            thrown(IllegalArgumentException.class, () -> new LoopRange("Strategy", "run", 7, 6, 1));
            thrown(IllegalArgumentException.class, () -> new LoopRange("Strategy", "run", 3, 7, 0));
        });

        kit.test("structure: the summary lists every loop with its class's binary name, its method, its lines and its depth", () -> {
            String source = "public class Strategy {\n"
                    + "    public void run(Drone drone, Farm farm) {\n"
                    + "        for (int y = 0; y < 2; y++) {\n"
                    + "            for (int x = 0; x < 2; x++) {\n"
                    + "                drone.scan();\n"
                    + "            }\n"
                    + "        }\n"
                    + "        while (drone.x() > 0) {\n"
                    + "            drone.moveWest();\n"
                    + "        }\n"
                    + "    }\n"
                    + "\n"
                    + "    public Strategy() {\n"
                    + "        int i = 0;\n"
                    + "        do {\n"
                    + "            i++;\n"
                    + "        } while (i < 2);\n"
                    + "    }\n"
                    + "}\n";
            List<LoopRange> loops = HarnessRuns.compile(AdHocSpec.of(), Wrapper.NONE, source).structure().loops();
            equal(List.of(new LoopRange("Strategy", "run", 3, 7, 1), new LoopRange("Strategy", "run", 4, 6, 2), new LoopRange("Strategy", "run", 8, 10, 1),
                    new LoopRange("Strategy", "<init>", 15, 17, 1)), loops, "loops in source order");
        });

        kit.test("probe: each sampled engine call counts for the API method the player called, at the loop depth around the call", () -> {
            String body = "for (int y = 0; y < 2; y++) {\n"
                    + "    for (int x = 0; x < 2; x++) {\n"
                    + "        drone.scan();\n"
                    + "    }\n"
                    + "}\n"
                    + "drone.plant(Crop.WHEAT);\n"
                    + "while (drone.x() < 1) {\n"
                    + "    drone.moveEast();\n"
                    + "}\n";
            Set<String> read = Set.of("Drone.scan", "Drone.plant", "Drone.moveEast", "Drone.x", "Drone.move");
            List<Integer> counts = firstCase(Wrapper.STRATEGY_BODY, body, read, state -> List.of(state.sampledCalls("Drone.scan"),
                    state.sampledCallsInLoops("Drone.scan", 2), state.sampledCallsInLoops("Drone.scan", 3), state.sampledCalls("Drone.plant"),
                    state.sampledCallsInLoops("Drone.plant", 1), state.sampledCalls("Drone.moveEast"), state.sampledCallsInLoops("Drone.moveEast", 1),
                    state.sampledCalls("Drone.x"), state.sampledCallsInLoops("Drone.x", 1), state.sampledCalls("Drone.move")));
            equal(List.of(4, 4, 0, 1, 0, 1, 1, 2, 2, 0), counts,
                    "scan 4 times 2 deep; plant once outside loops; moveEast once 1 deep (not counted as move); x() twice in the while header");
        });

        kit.test("probe: a loop in a helper called from a loop adds up: the helper's call runs two loops deep", () -> {
            String source = "public class Strategy {\n"
                    + "    public void run(Drone drone, Farm farm) {\n"
                    + "        for (int y = 0; y < 2; y++) {\n"
                    + "            scanRow(drone);\n"
                    + "        }\n"
                    + "    }\n"
                    + "\n"
                    + "    void scanRow(Drone drone) {\n"
                    + "        for (int x = 0; x < 3; x++) {\n"
                    + "            drone.scan();\n"
                    + "        }\n"
                    + "    }\n"
                    + "}\n";
            List<Integer> counts = firstCase(Wrapper.NONE, source, Set.of("Drone.scan"), state -> List.of(state.sampledCalls("Drone.scan"),
                    state.sampledCallsInLoops("Drone.scan", 2)));
            equal(List.of(6, 6), counts, "6 scans, all 2 loops deep");
        });

        kit.test("probe: an empty inner loop or a dead nested branch adds no depth: the work runs one loop deep", () -> {
            String empty = "for (int y = 0; y < 2; y++) {\n"
                    + "    for (int x = 0; x < 0; x++) {\n"
                    + "    }\n"
                    + "    drone.scan();\n"
                    + "}\n";
            equal(List.of(2, 0, 2), firstCase(Wrapper.STRATEGY_BODY, empty, Set.of("Drone.scan"), state -> List.of(state.sampledCalls("Drone.scan"),
                    state.sampledCallsInLoops("Drone.scan", 2), state.sampledCallsInLoops("Drone.scan", 1))), "empty inner loop");
            String dead = "for (int y = 0; y < 3; y++) {\n"
                    + "    if (y > 5) {\n"
                    + "        for (int x = 0; x < 2; x++) {\n"
                    + "            drone.scan();\n"
                    + "        }\n"
                    + "    }\n"
                    + "    drone.scan();\n"
                    + "}\n";
            equal(List.of(3, 0, 3), firstCase(Wrapper.STRATEGY_BODY, dead, Set.of("Drone.scan"), state -> List.of(state.sampledCalls("Drone.scan"),
                    state.sampledCallsInLoops("Drone.scan", 2), state.sampledCallsInLoops("Drone.scan", 1))), "dead nested branch");
        });

        kit.test("probe: every call of a declared API method is sampled, however many calls come first: 300 scans after 100 x() give 300", () -> {
            // Fix round 1 item 8 (finding 4): with only the first 64 calls and every 256th sampled, an 8 by 6 sweep's later
            // plants went unseen, so a program could plant its first rows from nested loops and the rest from a flat one.
            String body = "for (int i = 0; i < 100; i++) {\n    drone.x();\n}\nfor (int i = 0; i < 300; i++) {\n    drone.scan();\n}\n";
            equal(List.of(300, 300), firstCase(Wrapper.STRATEGY_BODY, body, Set.of("Drone.scan"), state -> List.of(state.sampledCalls("Drone.scan"),
                    state.sampledCallsInLoops("Drone.scan", 1))), "every scan, each one loop deep");
        });

        kit.test("budget: other calls keep the old policy, the first 64 engine calls and then every 256th: 300 steps give 65 samples", () -> {
            AtomicInteger undeclared = new AtomicInteger();
            Budget plain = counting(undeclared, 0L);
            for (int i = 0; i < 300; i++) {
                plain.step(ApiMethod.DRONE_SCAN);
            }
            equal(Limits.PROBE_EVERY_STEP_UNTIL + 1, undeclared.get(), "steps 1 to 64, then step 256");
            AtomicInteger declared = new AtomicInteger();
            Budget scans = counting(declared, ApiMethod.mask(Set.of("Drone.scan")));
            for (int i = 0; i < 300; i++) {
                scans.step(ApiMethod.DRONE_SCAN);
            }
            for (int i = 0; i < 300; i++) {
                scans.step(ApiMethod.DRONE_PLANT);
            }
            scans.step();
            equal(300 + 1, declared.get(), "all 300 scans, then of 300 plants only step 512; a step that names no method is never declared");
        });

        kit.test("probe: Farm, Shelf and Ledger calls are keyed by their API type; an API method never called has no samples", () -> {
            String body = "farm.width();\nfor (int i = 0; i < 2; i++) {\n    farm.tileAt(0, 0);\n}\n";
            equal(List.of(1, 2, 2, 0), firstCase(Wrapper.STRATEGY_BODY, body, Set.of("Farm.width", "Farm.tileAt", "Drone.plant"),
                    state -> List.of(state.sampledCalls("Farm.width"), state.sampledCalls("Farm.tileAt"), state.sampledCallsInLoops("Farm.tileAt", 1),
                            state.sampledCalls("Drone.plant"))), "farm calls");
        });

        kit.test("probe: a check may read only the API methods its objective declares; an undeclared one is a SpecError, not a silent 0", () -> {
            String message = thrown(SpecError.class, () -> firstCase(Wrapper.STRATEGY_BODY, "drone.scan();\n", Set.of("Drone.plant"),
                    state -> state.sampledCalls("Drone.scan"))).getMessage();
            check(message.contains("the check capture of ad-hoc failed on case 0: java.lang.IllegalStateException: a check read the calls of Drone.scan, "
                    + "which the objective's sampledApis() does not list"), message);
            thrown(SpecError.class, () -> firstCase(Wrapper.STRATEGY_BODY, "drone.scan();\n", Set.of(), state -> state.sampledCallsInLoops("Drone.scan", 1)));
            String unknown = thrown(SpecError.class, () -> HarnessRuns.run(AdHocSpec.of(ALWAYS).withSampledApis(Set.of("Drone.plnt")), Wrapper.STRATEGY_BODY,
                    "drone.scan();\n", HarnessRuns.SEED)).getMessage();
            check(unknown.contains("Drone.plnt"), "an unknown name is refused before any case runs: " + unknown);
        });

        kit.test("api ids: one per player API method, named as StackProbe names it; a mask refuses an unknown name", () -> {
            Set<String> methods = new TreeSet<>();
            for (Class<?> api : List.of(Drone.class, Farm.class, Shelf.class, Ledger.class, farmbots.api.SeedHopper.class,
                    farmbots.api.SprinklerPost.class, farmbots.api.RowCart.class, farmbots.api.PackingPress.class, farmbots.api.Silo.class, farmbots.api.CrateStack.class, farmbots.api.TractorBench.class)) {
                for (Method method : api.getMethods()) {
                    methods.add(api.getSimpleName() + "." + method.getName());
                }
            }
            equal(methods, new TreeSet<>(ApiMethod.names()), "every API method has an id, and every id an API method");
            equal(ApiMethod.names().size(), new HashSet<>(ApiMethod.names()).size(), "no name twice");
            check(ApiMethod.names().size() < ApiMethod.NONE, "the ids fit below NONE in a long mask");
            equal(1L << ApiMethod.DRONE_PLANT | 1L << ApiMethod.FARM_TILE_AT, ApiMethod.mask(Set.of("Drone.plant", "Farm.tileAt")), "a mask");
            equal(0L, ApiMethod.mask(Set.of()), "the empty mask");
            String message = thrown(IllegalArgumentException.class, () -> ApiMethod.mask(Set.of("Drone.fly"))).getMessage();
            check(message.startsWith("Drone.fly is not a player API method; the methods are CrateStack.isEmpty, CrateStack.peek, "), message);
            thrown(IllegalArgumentException.class, () -> new Budget(10, 10, null, 1L));
            thrown(IllegalArgumentException.class, () -> new Budget(10, 10, () -> { }, 1L << ApiMethod.NONE));
        });

        kit.test("api ids: every API entry point tells its budget its own id, whatever entry point it goes through", () -> {
            List<String> wrong = new ArrayList<>();
            for (Class<?> api : List.of(Drone.class, Farm.class, Shelf.class, Ledger.class)) {
                for (Method method : api.getMethods()) {
                    String name = api.getSimpleName() + "." + method.getName();
                    long own = ApiMethod.mask(Set.of(name));
                    long others = ApiMethod.mask(new HashSet<>(ApiMethod.names())) & ~own;
                    int sampledAsOwn = sampleAfterWarmUp(api, method, name, own);
                    int sampledAsOther = sampleAfterWarmUp(api, method, name, others);
                    if (sampledAsOwn != 1 || sampledAsOther != 0) {
                        wrong.add(method + ": sampled " + sampledAsOwn + " times with its own id declared and " + sampledAsOther + " with every other");
                    }
                }
            }
            equal(List.of(), wrong, "entry points that pass another method's id, or none");
        });
    }

    /**
     * Calls one API method on a fresh farm after 64 engine calls that name no method, so only a declared id gets
     * that call sampled (step 65 is past the first 64 and not a multiple of 256); returns its samples under name.
     */
    private static int sampleAfterWarmUp(Class<?> api, Method method, String name, long alwaysSampled) {
        StackProbe probe = new StackProbe(LoopEvidenceTests.class.getClassLoader());
        Budget budget = new Budget(10_000, 10_000, probe, alwaysSampled);
        RunSession session = new RunSession(budget, new OutputCap(4_096), Plot.of(3, 3).withShelf(5, 3).withLedger(1, 2), false);
        Map<Class<?>, Object> targets = Map.of(Drone.class, session.drone(), Farm.class, session.world(), Shelf.class, session.world().shelfHandle(),
                Ledger.class, session.world().ledgerHandle());
        for (int i = 0; i < Limits.PROBE_EVERY_STEP_UNTIL; i++) {
            budget.step();
        }
        Class<?>[] types = method.getParameterTypes();
        Object[] arguments = new Object[types.length];
        for (int i = 0; i < types.length; i++) {
            arguments[i] = sample(types[i]);
        }
        try {
            method.invoke(targets.get(api), arguments);
        } catch (InvocationTargetException e) {
            // A refused call (a move off the field, say) still counted its step first; only the sample matters here.
        } catch (IllegalAccessException e) {
            throw new IllegalStateException(e);
        }
        return probe.calls(name);
    }

    private static Object sample(Class<?> type) {
        if (type == int.class) {
            return 0;
        }
        if (type == double.class) {
            return 0.5;
        }
        if (type == boolean.class) {
            return true;
        }
        if (type == String.class) {
            return "w";
        }
        if (type == Direction.class) {
            return Direction.EAST;
        }
        if (type == Crop.class) {
            return Crop.WHEAT;
        }
        throw new IllegalStateException("no sample for " + type);
    }
}
