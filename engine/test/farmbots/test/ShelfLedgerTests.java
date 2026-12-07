package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.api.Ledger;
import farmbots.api.Shelf;
import farmbots.core.Budget;
import farmbots.core.OpCounter;
import farmbots.core.OutputCap;
import farmbots.core.Plot;
import farmbots.core.RunSession;
import farmbots.core.Status;
import farmbots.verify.PlayerCompiler;
import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Shelf and Ledger (M1 step 4, AGENTS.md §5.3 operation counting): the only way to read their values;
 * compare, swap and probe each cost 1 engine step, 1 tick and 1 counted op; an index outside the row
 * throws IllegalArgumentException with a plain message and costs no tick and no op.
 */
final class ShelfLedgerTests {
    private ShelfLedgerTests() {
    }

    static RunSession session(Budget budget, Plot plot) {
        return new RunSession(budget, new OutputCap(64), plot, false);
    }

    static void register(TestKit kit) {
        kit.test("plot: an immutable start state: size, and the shelf's and ledger's values, copied in and out", () -> {
            int[] values = {5, 3, 9};
            Plot plot = Plot.of(4, 2).withShelf(values).withLedger(1, 2);
            values[0] = 100;
            equal("[5, 3, 9]", Arrays.toString(plot.shelf()), "copied in");
            plot.shelf()[1] = 100;
            equal("[5, 3, 9]", Arrays.toString(plot.shelf()), "copied out");
            check(plot.hasShelf() && plot.hasLedger(), "both rows present");
            check(!Plot.of(4, 2).hasShelf() && !Plot.of(4, 2).hasLedger(), "a bare plot has neither");
            check(Plot.of(1, 1).withShelf().hasShelf(), "an empty shelf is still a shelf");
            equal(4, plot.width(), "width");
            equal(2, plot.height(), "height");
            thrown(IllegalArgumentException.class, () -> Plot.of(0, 1));
            thrown(IllegalStateException.class, () -> Plot.of(1, 1).shelf());
            thrown(IllegalStateException.class, () -> Plot.of(1, 1).ledger());
            thrown(NullPointerException.class, () -> Plot.of(1, 1).withShelf((int[]) null));
        });

        kit.test("shelf: compare and swap each cost 1 step, 1 tick and 1 op; size() costs only its step; the world's clock follows the ticks", () -> {
            Budget budget = new Budget(5_000, 1_000);
            RunSession run = session(budget, Plot.of(4, 1).withShelf(5, 3, 9));
            Shelf shelf = run.world().shelf();
            equal(1, budget.steps(), "farm.shelf() is one engine call");
            equal(3, shelf.size(), "size");
            equal(2, budget.steps(), "size() is one engine call");
            equal(0, budget.ticks(), "size() costs no tick");
            check(shelf.compare(0, 1) > 0, "5 is larger than 3");
            check(shelf.compare(1, 2) < 0, "3 is smaller than 9");
            equal(0, shelf.compare(2, 2), "an item equals itself");
            shelf.swap(0, 1);
            check(shelf.compare(0, 1) < 0, "after the swap, 3 comes before 5");
            OpCounter ops = run.world().ops();
            equal(4, ops.compares(), "compares");
            equal(1, ops.swaps(), "swaps");
            equal(0, ops.probes(), "probes");
            equal(5, budget.ticks(), "one tick per compare and swap");
            equal(7, budget.steps(), "one step per engine call");
            equal(5, run.world().currentTick(), "the world's clock");
            equal("[3, 5, 9]", Arrays.toString(run.world().shelfValues()), "the engine reads the shelf's final order");
        });

        kit.test("ledger: probe(i) returns entry i and costs 1 step, 1 tick and 1 op; size() costs only its step", () -> {
            Budget budget = new Budget(5_000, 1_000);
            RunSession run = session(budget, Plot.of(4, 1).withLedger(2, 4, 8, 16));
            Ledger ledger = run.world().ledger();
            equal(4, ledger.size(), "size");
            equal(8, ledger.probe(2), "probe(2)");
            equal(2, ledger.probe(0), "probe(0)");
            equal(2, run.world().ops().probes(), "probes");
            equal(2, budget.ticks(), "ticks");
            equal(4, budget.steps(), "steps");
            equal("[2, 4, 8, 16]", Arrays.toString(run.world().ledgerValues()), "the engine reads the ledger");
        });

        kit.test("shelf and ledger: an index outside the row throws IllegalArgumentException with a plain message; it costs its step but no tick and no op", () -> {
            Budget budget = new Budget(5_000, 1_000);
            RunSession run = session(budget, Plot.of(4, 1).withShelf(5, 3, 9).withLedger(7, 8));
            Shelf shelf = run.world().shelf();
            Ledger ledger = run.world().ledger();
            equal("compare(3, 0): the shelf's indexes run from 0 to 2.", thrown(IllegalArgumentException.class, () -> shelf.compare(3, 0)).getMessage(),
                    "compare past the end");
            equal("swap(0, -1): the shelf's indexes run from 0 to 2.", thrown(IllegalArgumentException.class, () -> shelf.swap(0, -1)).getMessage(),
                    "swap before the start");
            equal("probe(2): the ledger's indexes run from 0 to 1.", thrown(IllegalArgumentException.class, () -> ledger.probe(2)).getMessage(),
                    "probe past the end");
            OpCounter ops = run.world().ops();
            equal(0, ops.compares() + ops.swaps() + ops.probes(), "refused calls count no op");
            equal(0, budget.ticks(), "refused calls cost no tick");
            equal(5, budget.steps(), "each call still counts its step");
            equal("[5, 3, 9]", Arrays.toString(run.world().shelfValues()), "the shelf is unchanged");
            Budget empty = new Budget(5_000, 1_000);
            RunSession bare = session(empty, Plot.of(1, 1).withShelf().withLedger());
            equal("compare(0, 0): the shelf is empty.", thrown(IllegalArgumentException.class, () -> bare.world().shelf().compare(0, 0)).getMessage(),
                    "an empty shelf");
            equal("probe(0): the ledger is empty.", thrown(IllegalArgumentException.class, () -> bare.world().ledger().probe(0)).getMessage(),
                    "an empty ledger");
            equal(0, bare.world().shelf().size(), "an empty shelf has size 0");
        });

        kit.test("shelf and ledger: a plot without them still refuses farm.shelf() and farm.ledger() with IllegalStateException", () -> {
            RunSession run = session(new Budget(5_000, 1_000), Plot.of(2, 2));
            equal("This plot has no shelf.", thrown(IllegalStateException.class, () -> run.world().shelf()).getMessage(), "shelf");
            equal("This plot has no ledger.", thrown(IllegalStateException.class, () -> run.world().ledger()).getMessage(), "ledger");
            check(!run.world().hasShelf() && !run.world().hasLedger(), "the engine side agrees");
            thrown(IllegalStateException.class, () -> run.world().shelfValues());
            thrown(IllegalStateException.class, () -> run.world().ledgerValues());
        });

        kit.test("shelf and ledger: no raw array handle: the API returns no array, farm.shelf() is the same shelf each time, and the engine's reads are copies", () -> {
            for (Class<?> api : new Class<?>[] {Shelf.class, Ledger.class}) {
                for (Method method : api.getMethods()) {
                    check(!method.getReturnType().isArray(), api.getSimpleName() + "." + method.getName() + " returns no array");
                }
            }
            RunSession run = session(new Budget(5_000, 1_000), Plot.of(4, 1).withShelf(5, 3).withLedger(1, 2));
            check(run.world().shelf() == run.world().shelf(), "one shelf per plot");
            check(run.world().ledger() == run.world().ledger(), "one ledger per plot");
            run.world().shelfValues()[0] = 100;
            run.world().ledgerValues()[0] = 100;
            equal("[5, 3]", Arrays.toString(run.world().shelfValues()), "the shelf did not change");
            equal("[1, 2]", Arrays.toString(run.world().ledgerValues()), "the ledger did not change");
            equal("Shelf", run.world().shelf().toString(), "constant toString");
            equal("Ledger", run.world().ledger().toString(), "constant toString");
            PlayerCompiler.Compilation cast = Gates.body("Object held = farm.shelf();\nint n = ((farmbots.core.ShelfImpl) held).size();\n");
            equal(Status.COMPILE_ERROR, cast.status(), "player code cannot name the engine's shelf class: " + cast.diagnostics());
        });

        kit.test("shelf: the ticks budget refuses a compare it cannot pay for: no op, no tick, the stop is sticky", () -> {
            Budget budget = new Budget(2, 1_000);
            RunSession run = session(budget, Plot.of(4, 1).withShelf(1, 2, 3));
            RunSession.Outcome outcome = run.run((drone, farm) -> {
                Shelf shelf = farm.shelf();
                shelf.compare(0, 1);
                shelf.swap(1, 2);
                shelf.compare(0, 2);
            });
            equal(Status.OK, outcome.status(), "the day's ticks are spent: ok");
            equal(1, run.world().ops().compares(), "the refused compare is not counted");
            equal(1, run.world().ops().swaps(), "swaps");
            equal(2, budget.ticks(), "ticks never pass the limit");
        });

        // The sweep walks the overflow point across swap's call tree. Its callees are tiny (C1 inlines them), so
        // an overflow after swap's step may never happen at all; the test checks every depth either way: the
        // shelf is whole, and the status, the op count and the ticks agree with what happened.
        kit.test("shelf: at every stack depth near the limit a swap is whole or not done, and the run's status, ops and ticks agree", () -> {
            StackEdge edge = new StackEdge();
            int overflows = 0;
            for (int round = 0; round < BudgetTests.EDGE_ROUNDS; round++) {
                for (int depth : StackEdge.depths(edge.limit())) {
                    Budget budget = new Budget(5_000, 1_000_000);
                    RunSession run = session(budget, Plot.of(2, 1).withShelf(1, 2));
                    Shelf shelf = run.world().shelf();
                    int before = budget.steps();
                    AtomicReference<Throwable> swallowed = new AtomicReference<>();
                    RunSession.Outcome outcome = run.run((drone, farm) -> swallowed.set(edge.at(depth, () -> shelf.swap(0, 1))));
                    String order = Arrays.toString(run.world().shelfValues());
                    check(order.equals("[1, 2]") || order.equals("[2, 1]"), "never half-swapped (depth " + depth + "): " + order);
                    boolean overflowed = swallowed.get() instanceof StackOverflowError;
                    overflows += overflowed ? 1 : 0;
                    if (overflowed && budget.steps() > before) {
                        equal(Status.RUNTIME_ERROR, outcome.status(), "an overflow inside swap ends the run (depth " + depth + ")");
                        check(budget.tornCall().orElse(null) == outcome.thrown(), "the swap's handler recorded it (depth " + depth + ")");
                        continue;
                    }
                    if (outcome.status() == Status.RUNTIME_ERROR) {
                        check(overflowed && budget.tornCall().orElse(null) == swallowed.get(), "a runtime error before the step is the recorded overflow");
                        continue;
                    }
                    equal(Status.OK, outcome.status(), "no overflow inside the engine (depth " + depth + ")");
                    // Overflowing on the way into swap, before its step, leaves everything as it was; otherwise the swap is whole.
                    int swaps = overflowed ? 0 : 1;
                    equal(overflowed ? "[1, 2]" : "[2, 1]", order, "the shelf (depth " + depth + ")");
                    equal(swaps, run.world().ops().swaps(), "swaps counted (depth " + depth + ")");
                    equal(swaps, budget.ticks(), "ticks paid (depth " + depth + ")");
                }
            }
            check(overflows > 0, "the sweep reached the stack's limit");
        });
    }
}
