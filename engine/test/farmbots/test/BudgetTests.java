package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.core.Budget;
import farmbots.core.BudgetStop;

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
    }
}
