package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.core.Budget;
import farmbots.core.BudgetStop;
import java.lang.reflect.Field;
import java.util.List;
import java.util.Optional;

/** Budget and BudgetStop: ticks, steps, the deadline flag and why catch (Exception) cannot swallow a stop. */
final class BudgetTests {
    private BudgetTests() {
    }

    static void register(TestKit kit) {
        kit.test("budget: counts every engine call and stops after the step limit", () -> {
            Budget budget = new Budget(10, 3);
            budget.step();
            budget.step();
            budget.step();
            BudgetStop stop = thrown(BudgetStop.class, budget::step);
            equal(BudgetStop.Reason.STEPS, stop.reason(), "reason");
            equal(stop, budget.stop().orElseThrow(), "recorded stop");
        });

        kit.test("budget: spends ticks and refuses a cost that would pass the tick limit", () -> {
            Budget budget = new Budget(5, 100);
            budget.spendTicks(2);
            budget.spendTicks(2);
            BudgetStop stop = thrown(BudgetStop.class, () -> budget.spendTicks(2));
            equal(BudgetStop.Reason.TICKS, stop.reason(), "reason");
            equal(4, budget.ticks(), "ticks after the refused cost");
            equal(5, budget.tickLimit(), "tick limit");
        });

        kit.test("budget: a stop is sticky, so every later engine call throws the same stop", () -> {
            Budget budget = new Budget(1, 100);
            BudgetStop first = thrown(BudgetStop.class, () -> budget.spendTicks(2));
            check(thrown(BudgetStop.class, budget::step) == first, "step() rethrows the first stop");
            check(thrown(BudgetStop.class, () -> budget.spendTicks(0)) == first, "spendTicks() rethrows the first stop");
        });

        kit.test("budget: expire() makes the next engine call stop with TIME", () -> {
            Budget budget = new Budget(10, 100);
            budget.step();
            check(!budget.isExpired(), "not expired yet");
            budget.expire();
            check(budget.isExpired(), "expired");
            equal(BudgetStop.Reason.TIME, thrown(BudgetStop.class, budget::step).reason(), "reason");
        });

        kit.test("budget stop: is an Error, so catch (Exception) and catch (RuntimeException) cannot swallow it", () -> {
            check(Error.class.isAssignableFrom(BudgetStop.class), "BudgetStop extends Error");
            check(!Exception.class.isAssignableFrom(BudgetStop.class), "BudgetStop is not an Exception");
            Budget budget = new Budget(1, 100);
            BudgetStop stop = thrown(BudgetStop.class, () -> {
                try {
                    budget.spendTicks(5);
                } catch (Exception swallowed) {
                    throw new AssertionError("catch (Exception) caught the budget stop", swallowed);
                }
            });
            equal(BudgetStop.Reason.TICKS, stop.reason(), "reason");
        });

        kit.test("budget stop: carries no stack trace and names its limit", () -> {
            Budget budget = new Budget(10, 1);
            budget.step();
            BudgetStop stop = thrown(BudgetStop.class, budget::step);
            equal(0, stop.getStackTrace().length, "stack trace length");
            check(stop.getMessage().contains("1 engine call"), "message: " + stop.getMessage());
        });

        kit.test("budget: refuses non-positive limits and negative costs", () -> {
            thrown(IllegalArgumentException.class, () -> new Budget(0, 10));
            thrown(IllegalArgumentException.class, () -> new Budget(10, 0));
            thrown(IllegalArgumentException.class, () -> new Budget(10, 10).spendTicks(-1));
        });

        kit.test("budget: limitReached() reads the budget's own state: the stored stop, else the deadline, else steps past the limit", () -> {
            Budget full = new Budget(3, 2);
            equal(Optional.empty(), full.limitReached(), "a fresh budget");
            full.spendTicks(3);
            full.step();
            full.step();
            equal(Optional.empty(), full.limitReached(), "exactly at both limits is no stop");
            Budget late = new Budget(10, 10);
            late.expire();
            equal(Optional.of(BudgetStop.Reason.TIME), late.limitReached(), "the deadline passed, though no engine call has thrown");
            equal(Optional.empty(), late.stop(), "no stop thrown yet");
            Budget counted = new Budget(10, 1);
            counted.step();
            thrown(BudgetStop.class, counted::step);
            forgetStop(counted);
            equal(Optional.of(BudgetStop.Reason.STEPS), counted.limitReached(), "steps past the limit decide even with no stop stored");
            Budget refused = new Budget(1, 10);
            thrown(BudgetStop.class, () -> refused.spendTicks(2));
            refused.expire();
            equal(Optional.of(BudgetStop.Reason.TICKS), refused.limitReached(), "the stop stored first outranks a later deadline");
        });

        kit.test("budget: each limit's stop is built with the budget, so the stop path allocates nothing", () -> {
            Budget steps = new Budget(10, 1);
            BudgetStop builtSteps = builtStop(steps, "stepsStop");
            steps.step();
            check(thrown(BudgetStop.class, steps::step) == builtSteps, "the step stop thrown is the one built with the budget");
            Budget ticks = new Budget(1, 10);
            BudgetStop builtTicks = builtStop(ticks, "ticksStop");
            check(thrown(BudgetStop.class, () -> ticks.spendTicks(2)) == builtTicks, "the tick stop thrown is the one built with the budget");
            Budget time = new Budget(10, 10);
            BudgetStop builtTime = builtStop(time, "timeStop");
            time.expire();
            check(thrown(BudgetStop.class, time::step) == builtTime, "the time stop thrown is the one built with the budget");
            equal(List.of(BudgetStop.Reason.STEPS, BudgetStop.Reason.TICKS, BudgetStop.Reason.TIME),
                    List.of(builtSteps.reason(), builtTicks.reason(), builtTime.reason()), "one stop per reason");
        });

        kit.test("budget: a step, tick or time stop is stored before it is thrown, even when the stack overflows around it", () -> {
            StackEdge edge = new StackEdge();
            int overflows = 0;
            int stops = 0;
            for (int round = 0; round < EDGE_ROUNDS; round++) {
                for (int depth : StackEdge.depths(edge.limit())) {
                    Budget steps = new Budget(10, 1);
                    steps.step();
                    Throwable stepEnd = edge.at(depth, steps::step);
                    thrownIsStored(steps, stepEnd, "step limit", depth);
                    check(steps.steps() <= 1 || steps.stop().isPresent(), "steps " + steps.steps() + " are over the limit of 1 with no stop stored"
                            + " (depth " + depth + ", " + stepEnd + ")");
                    Budget ticks = new Budget(1, 100);
                    thrownIsStored(ticks, edge.at(depth, () -> ticks.spendTicks(2)), "tick limit", depth);
                    equal(0, ticks.ticks(), "a cost past the tick limit is never spent (depth " + depth + ")");
                    Budget time = new Budget(10, 100);
                    time.expire();
                    thrownIsStored(time, edge.at(depth, time::step), "time limit", depth);
                    equal(0, time.steps(), "an expired budget counts no step (depth " + depth + ")");
                    overflows += stepEnd instanceof StackOverflowError ? 1 : 0;
                    stops += stepEnd instanceof BudgetStop ? 1 : 0;
                }
            }
            check(overflows > 0 && stops > 0, "the sweep reached the stack's edge: " + overflows + " overflows, " + stops + " stops");
        });
    }

    /** Sweeps per edge test: the stack's edge moves a little as the JIT compiles, so a few rounds cover it. */
    static final int EDGE_ROUNDS = 3;

    /** Clears the stored stop, as if its store had been lost: limitReached() must not rest on it alone. */
    private static void forgetStop(Budget budget) throws ReflectiveOperationException {
        Field stop = Budget.class.getDeclaredField("stop");
        stop.setAccessible(true);
        stop.set(budget, null);
    }

    /** The stop the budget built for one limit when it was made. */
    private static BudgetStop builtStop(Budget budget, String field) throws ReflectiveOperationException {
        Field built = Budget.class.getDeclaredField(field);
        built.setAccessible(true);
        return (BudgetStop) built.get(budget);
    }

    /**
     * A BudgetStop that escapes is the stop the budget stored. The sweeps judge a StackOverflowError by
     * the state it left (a step counted past the limit must have its stop stored), never by its stack
     * trace: the interpreter pushes a call's frame before it checks the stack, so a trace can name
     * Budget.step at its first line when not one of its bytecodes ran.
     */
    static void thrownIsStored(Budget budget, Throwable escaped, String limit, int depth) {
        if (escaped instanceof BudgetStop) {
            check(budget.stop().orElse(null) == escaped, limit + ": the stop thrown is the stop stored (depth " + depth + ")");
        }
    }
}
