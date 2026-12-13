package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.cli.MiniJson;
import farmbots.core.Budget;
import farmbots.core.BudgetStop;
import farmbots.core.Envelope;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.RunSession;
import farmbots.core.Status;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

/** RunSession: how a run ends decides its status; frames and output survive every ending. */
final class RunSessionTests {
    private RunSessionTests() {
    }

    static RunSession session(int tickLimit, int stepLimit) {
        return new RunSession(new Budget(tickLimit, stepLimit), new OutputCap(64), 6, 4);
    }

    static List<String> kinds(Envelope.RunPart part) {
        return Fixture.kinds(part.recording().frames());
    }

    /** Watches made at a shallow depth before the sweep's watches at the stack's edge. */
    private static final int SHALLOW_WATCHES = 8;
    /** 2^6 = 64 names, more than the 32-name cap. */
    private static final int COLLIDING_BITS = 6;

    /** The run part as the envelope renders it, parsed. */
    static Map<?, ?> envelope(Envelope.RunPart part) throws MiniJson.ParseException {
        byte[] json = new Envelope(Status.OK, "r", "o", List.of(), part, "0123456789abcdef", 0).toJson();
        return (Map<?, ?>) MiniJson.parse(new String(json, StandardCharsets.UTF_8));
    }

    static Object at(Map<?, ?> envelope, String... path) {
        Object current = envelope;
        for (String step : path) {
            current = ((Map<?, ?>) current).get(step);
        }
        return current;
    }

    /**
     * 2^bits distinct names with one String.hashCode: each is "Aa" or "BB" per bit, and those two have
     * equal hashes. In a HashMap they share one bucket, the path where an insert links a node before it
     * counts it.
     */
    static List<String> collidingNames(int bits) {
        List<String> names = new ArrayList<>();
        for (int n = 0; n < 1 << bits; n++) {
            StringBuilder name = new StringBuilder();
            for (int bit = 0; bit < bits; bit++) {
                name.append((n >> bit & 1) == 0 ? "Aa" : "BB");
            }
            names.add(name.toString());
        }
        return names;
    }

    static void register(TestKit kit) {
        kit.test("session: a program that returns is ok, with its frames and an end frame", () -> {
            RunSession session = session(5_000, 1_000);
            RunSession.Outcome outcome = session.run((drone, farm) -> drone.moveEast());
            equal(Status.OK, outcome.status(), "status");
            equal(null, outcome.thrown(), "thrown");
            Envelope.RunPart part = session.runPart(null);
            equal(List.of("move", "end"), kinds(part), "frames");
            equal(5_000, part.tickLimit(), "tick limit");
            equal(1, part.ticks(), "ticks");
        });

        kit.test("session: using up the tick budget ends the run as ok, even through catch (Exception)", () -> {
            RunSession session = session(5, 1_000);
            RunSession.Outcome outcome = session.run((drone, farm) -> {
                while (true) {
                    try {
                        drone.moveEast();
                        drone.moveWest();
                    } catch (Exception e) {
                        throw new AssertionError("caught " + e);
                    }
                }
            });
            equal(Status.OK, outcome.status(), "status");
            equal(5, session.runPart(null).ticks(), "ticks");
        });

        kit.test("session: the step limit ends the run as time_limit", () -> {
            RunSession session = session(5_000, 100);
            equal(Status.TIME_LIMIT, session.run((drone, farm) -> {
                while (true) {
                    drone.x();
                }
            }).status(), "status");
        });

        kit.test("session: an expired budget stops the run at its next engine call, as time_limit", () -> {
            Budget budget = new Budget(5_000, 1_000);
            RunSession session = new RunSession(budget, new OutputCap(64), 6, 4);
            RunSession.Outcome outcome = session.run((drone, farm) -> {
                drone.moveEast();
                budget.expire();
                drone.moveEast();
            });
            equal(Status.TIME_LIMIT, outcome.status(), "status");
            equal(List.of("move", "end"), kinds(session.runPart(null)), "frames");
        });

        kit.test("session: a budget stop the program swallows still decides the status", () -> {
            RunSession session = session(5_000, 50);
            RunSession.Outcome outcome = session.run((drone, farm) -> {
                try {
                    while (true) {
                        drone.y();
                    }
                } catch (Throwable swallowed) {
                    drone.hashCode();
                }
            });
            equal(Status.TIME_LIMIT, outcome.status(), "status");
            equal(null, outcome.thrown(), "thrown");
        });

        kit.test("session: an exception is a runtime_error that keeps the frames before it", () -> {
            RunSession session = session(5_000, 1_000);
            IllegalArgumentException boom = new IllegalArgumentException("bad");
            RunSession.Outcome outcome = session.run((drone, farm) -> {
                drone.moveEast();
                throw boom;
            });
            equal(Status.RUNTIME_ERROR, outcome.status(), "status");
            check(outcome.thrown() == boom, "thrown");
            equal(List.of("move", "end"), kinds(session.runPart(null)), "frames");
        });

        kit.test("session: OutOfMemoryError is memory_limit", () -> {
            RunSession session = session(5_000, 1_000);
            equal(Status.MEMORY_LIMIT, session.run((drone, farm) -> {
                throw new OutOfMemoryError("test");
            }).status(), "status");
        });

        kit.test("session: a snapshot mid-run holds the frames so far plus an end frame", () -> {
            RunSession session = session(5_000, 1_000);
            AtomicReference<Envelope.RunPart> during = new AtomicReference<>();
            session.run((drone, farm) -> {
                drone.moveEast();
                during.set(session.snapshotPart());
                drone.moveEast();
            });
            equal(List.of("move", "end"), kinds(during.get()), "snapshot frames");
            equal(2, during.get().recording().frameCount(), "snapshot frame count");
            equal(null, during.get().runtimeError(), "snapshot runtime error");
            equal(List.of("move", "move", "end"), kinds(session.runPart(null)), "final frames");
        });

        kit.test("session: a program that returns after the deadline is time_limit: the budget's sticky state decides", () -> {
            Budget budget = new Budget(5_000, 1_000);
            RunSession session = new RunSession(budget, new OutputCap(64), 6, 4);
            RunSession.Outcome outcome = session.run((drone, farm) -> {
                drone.moveEast();
                budget.expire();
            });
            equal(Status.TIME_LIMIT, outcome.status(), "status");
            equal(null, outcome.thrown(), "thrown");
            equal(List.of("move", "end"), kinds(session.runPart(null)), "frames");
        });

        kit.test("session: a StackOverflowError inside a drone call is a runtime_error even when the program swallows it; ticks are the budget's", () -> {
            StackEdge edge = new StackEdge();
            int torn = 0;
            for (int round = 0; round < BudgetTests.EDGE_ROUNDS; round++) {
                for (int depth : StackEdge.depths(edge.limit())) {
                    Budget budget = new Budget(5_000, 1_000_000);
                    RunSession session = new RunSession(budget, new OutputCap(64), 12, 8);
                    AtomicReference<Throwable> swallowed = new AtomicReference<>();
                    RunSession.Outcome outcome = session.run((drone, farm) -> swallowed.set(edge.at(depth, drone::moveEast)));
                    Envelope.RunPart part = session.runPart(null);
                    equal((long) budget.ticks(), at(envelope(part), "run", "ticks"), "the envelope's ticks are the budget's (depth " + depth + ")");
                    boolean overflowed = swallowed.get() instanceof StackOverflowError;
                    if (overflowed && budget.steps() > 0) {
                        // The call counted its step, so the overflow struck inside it, wherever its other work stopped.
                        torn++;
                        equal(Status.RUNTIME_ERROR, outcome.status(), "an overflow inside the drone call ends the run (depth " + depth + ")");
                        check(outcome.thrown() instanceof StackOverflowError, "the runtime error is the overflow: " + outcome.thrown());
                        check(budget.tornCall().orElse(null) == outcome.thrown(), "the drone call's handler recorded it (depth " + depth + ")");
                        continue;
                    }
                    if (outcome.status() == Status.RUNTIME_ERROR) {
                        // Before the step: the call's own handler may still have caught it (a callee overflowing at its entry).
                        check(overflowed && outcome.thrown() == swallowed.get() && budget.tornCall().orElse(null) == swallowed.get(),
                                "a runtime error before the step is the swallowed overflow its handler recorded (depth " + depth + ")");
                        continue;
                    }
                    equal(Status.OK, outcome.status(), "status without an overflow inside the engine (depth " + depth + ")");
                    int moved = session.world().currentTick();
                    equal(moved, budget.ticks(), "the world and the budget agree (depth " + depth + ")");
                    equal(moved == 1 ? List.of("move", "end") : List.of("end"), kinds(part), "the replay agrees with the world (depth " + depth + ")");
                }
            }
            check(torn > 0, "the sweep reached inside the drone call");
        });

        kit.test("session: a torn engine call or write outranks what the program threw or swallowed and the tick limit; a step or time limit outranks all of them", () -> {
            Budget spent = new Budget(2, 1_000);
            StackOverflowError early = new StackOverflowError();
            RunSession.Outcome ticksAfterTear = new RunSession(spent, new OutputCap(64), 6, 4).run((drone, farm) -> {
                record(spent, "torn", early);
                drone.moveEast();
                drone.moveWest();
                drone.moveEast();
            });
            equal(BudgetStop.Reason.TICKS, spent.limitReached().orElse(null), "the third move ran out of ticks");
            equal(Status.RUNTIME_ERROR, ticksAfterTear.status(), "a torn call, then the tick limit: the replay may not match the world, so not ok");
            check(ticksAfterTear.thrown() == early, "the runtime error is the torn call's overflow: " + ticksAfterTear.thrown());
            Budget budget = new Budget(5_000, 1_000);
            StackOverflowError call = new StackOverflowError();
            RunSession.Outcome swallowed = new RunSession(budget, new OutputCap(64), 6, 4).run((drone, farm) -> {
                drone.moveEast();
                record(budget, "torn", call);
            });
            equal(Status.RUNTIME_ERROR, swallowed.status(), "a torn call, then a normal return");
            check(swallowed.thrown() == call, "the runtime error is the overflow the handler recorded");
            Budget throwing = new Budget(5_000, 1_000);
            RunSession.Outcome thrownLater = new RunSession(throwing, new OutputCap(64), 6, 4).run((drone, farm) -> {
                record(throwing, "torn", call);
                throw new IllegalStateException("later");
            });
            equal(Status.RUNTIME_ERROR, thrownLater.status(), "a torn call, then an exception");
            check(thrownLater.thrown() == call, "the torn call outranks the later exception: " + thrownLater.thrown());
            OutputCap cap = new OutputCap(64);
            StackOverflowError write = new StackOverflowError();
            RunSession.Outcome tornWrite = new RunSession(new Budget(5_000, 1_000), cap, 6, 4).run((drone, farm) -> record(cap, "torn", write));
            equal(Status.RUNTIME_ERROR, tornWrite.status(), "a torn write, then a normal return");
            check(tornWrite.thrown() == write && cap.tornWrite().orElse(null) == write, "the runtime error is the write's overflow");
            Budget late = new Budget(5_000, 1_000);
            RunSession.Outcome expired = new RunSession(late, new OutputCap(64), 6, 4).run((drone, farm) -> {
                record(late, "torn", call);
                late.expire();
            });
            equal(Status.TIME_LIMIT, expired.status(), "the deadline passed: time_limit outranks the torn call");
            equal(null, expired.thrown(), "a reached limit carries no throwable");
        });

        kit.test("session: watch() caps survive StackOverflowErrors inside watch(): at most 32 names reach the end frame", () -> {
            StackEdge edge = new StackEdge();
            List<String> names = collidingNames(COLLIDING_BITS);
            for (int round = 0; round < BudgetTests.EDGE_ROUNDS; round++) {
                for (int depth : StackEdge.depths(edge.limit())) {
                    RunSession session = session(5_000, 1_000_000);
                    session.run((drone, farm) -> {
                        for (int i = 0; i < names.size(); i++) {
                            String name = names.get(i);
                            if (i < SHALLOW_WATCHES) {
                                drone.watch(name, i);
                            } else {
                                edge.at(depth, () -> drone.watch(name, 1));
                            }
                        }
                    });
                    List<String> frames = session.runPart(null).recording().frames();
                    Map<?, ?> end = (Map<?, ?>) MiniJson.parse(frames.get(frames.size() - 1));
                    check(((Map<?, ?>) end.get("w")).size() <= Limits.MAX_WATCH_NAMES, "names in the end frame (depth " + depth + "): "
                            + ((Map<?, ?>) end.get("w")).size());
                }
            }
        });

        kit.test("session: the run part carries the captured output and the runtime error", () -> {
            OutputCap output = new OutputCap(4);
            RunSession session = new RunSession(new Budget(5_000, 1_000), output, 6, 4);
            session.run((drone, farm) -> output.write("hello".getBytes(StandardCharsets.UTF_8)));
            Envelope.RuntimeError error = new Envelope.RuntimeError("X", "m", "Strategy.java", 2);
            Envelope.RunPart part = session.runPart(error);
            equal("hell", part.stdout(), "stdout");
            check(part.stdoutTruncated(), "truncated");
            check(part.runtimeError() == error, "runtime error");
            check(session.drone() != null && session.world().columns() == 6, "drone and world");
        });
    }

    /** Stores value in the engine object's field, as the engine's own handler would (a one-field store). */
    static void record(Object target, String field, Object value) throws ReflectiveOperationException {
        Field slot = target.getClass().getDeclaredField(field);
        slot.setAccessible(true);
        slot.set(target, value);
    }
}
