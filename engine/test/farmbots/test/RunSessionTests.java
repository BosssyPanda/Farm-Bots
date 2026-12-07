package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.core.Budget;
import farmbots.core.Envelope;
import farmbots.core.OutputCap;
import farmbots.core.RunSession;
import farmbots.core.Status;
import java.nio.charset.StandardCharsets;
import java.util.List;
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

    static void register(TestKit kit) {
        kit.test("session: a program that returns is ok, with its frames and an end frame", () -> {
            RunSession session = session(5_000, 1_000);
            RunSession.Outcome outcome = session.run((drone, farm) -> drone.moveEast());
            equal(Status.OK, outcome.status(), "status");
            equal(null, outcome.thrown(), "thrown");
            Envelope.RunPart part = session.runPart(null);
            equal(List.of("move", "end"), kinds(part), "frames");
            equal(5_000, part.tickLimit(), "tick limit");
            equal(1, part.recording().ticksUsed(), "ticks");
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
            equal(5, session.runPart(null).recording().ticksUsed(), "ticks");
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
}
