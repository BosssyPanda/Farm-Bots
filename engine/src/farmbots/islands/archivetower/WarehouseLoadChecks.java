package farmbots.islands.archivetower;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import farmbots.harness.Values;
import java.util.Arrays;
import java.util.List;

/**
 * warehouse-load (Archive Tower, IB A3.4.2 data warehouses): a history of daily sales in dollars. The player writes
 * {@code int[] load(int[] history, int[] dollars, int[] cents)} (a NEW list: the old history, the dollars values, then
 * each cents value divided by 100; the old history must stay unchanged) and {@code int[] runningTotal(int[] history)}
 * (place i holds the sum of places 0 to i; the history must stay unchanged here too). The harness calls each method itself (wrapper none): case i calls
 * METHODS.get(i % 2) and each check judges only its own method's cases. Every load case adds at least 1 new value.
 *
 * <p>Rounds (case index / 2), the same shape on every seed: load round 0 starts from an empty history, round 1 sends
 * cents under 100 only (every one becomes 0), round 2 sends dollars only; runningTotal round 0 has 1 value, round 1 has
 * zeros in it. The other rounds are random.
 */
public final class WarehouseLoadChecks implements ObjectiveChecks {
    private static final String LOAD = "load";
    private static final String TOTAL = "runningTotal";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(LOAD, TOTAL);
    private static final int EMPTY_ROUND = 0;
    private static final int SMALL_CENTS_ROUND = 1;
    private static final int DOLLARS_ONLY_ROUND = 2;

    private static int[] draw(CaseRng rng, int length, int max) {
        int[] values = new int[length];
        for (int i = 0; i < length; i++) {
            values[i] = rng.nextInt(0, max + 1);
        }
        return values;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(TOTAL)) {
            int[] history = round == 0 ? draw(rng, 1, 9) : draw(rng, rng.nextInt(2, 9), 9);
            if (round == 1) {
                history[0] = 0;
                history[history.length - 1] = 0;
            }
            return new Case("the history " + Values.list(history), Plot.of(1, 1), Call.method(TOTAL, Call.of(history)));
        }
        int[] history = round == EMPTY_ROUND ? new int[0] : draw(rng, rng.nextInt(1, 7), 50);
        int[] dollars = draw(rng, rng.nextInt(0, 4), 40);
        int[] cents = round == SMALL_CENTS_ROUND ? draw(rng, rng.nextInt(1, 4), 99) : draw(rng, rng.nextInt(0, 4), 2500);
        if (round == SMALL_CENTS_ROUND) {
            dollars = new int[0];
        }
        if (round == DOLLARS_ONLY_ROUND) {
            dollars = draw(rng, rng.nextInt(1, 4), 40);
            cents = new int[0];
        }
        if (dollars.length + cents.length == 0) {
            dollars = new int[] {rng.nextInt(1, 40)};
        }
        return new Case("the history " + Values.list(history) + ", the dollars " + Values.list(dollars) + " and the cents " + Values.list(cents),
                Plot.of(1, 1), Call.method(LOAD, Call.of(history), Call.of(dollars), Call.of(cents)));
    }

    private static int[] loadOf(int[] history, int[] dollars, int[] cents) {
        int[] all = new int[history.length + dollars.length + cents.length];
        System.arraycopy(history, 0, all, 0, history.length);
        System.arraycopy(dollars, 0, all, history.length, dollars.length);
        for (int i = 0; i < cents.length; i++) {
            all[history.length + dollars.length + i] = cents[i] / 100;
        }
        return all;
    }

    private static int[] totalsOf(int[] history) {
        int[] totals = new int[history.length];
        int sum = 0;
        for (int i = 0; i < history.length; i++) {
            sum += history[i];
            totals[i] = sum;
        }
        return totals;
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("load-right", "Wrong history after the load", WarehouseLoadChecks::judgeLoad),
                new Check("total-right", "Wrong running totals", WarehouseLoadChecks::judgeTotal));
    }

    private static void judgeLoad(CaseState state, CheckResult result) {
        if (!state.call().name().equals(LOAD)) {
            result.pass();
            return;
        }
        int[] history = state.call().args().get(0).intArray();
        int[] dollars = state.call().args().get(1).intArray();
        int[] cents = state.call().args().get(2).intArray();
        int[] want = loadOf(history, dollars, cents);
        int[] got = state.returnedIntArray();
        if (!Arrays.equals(state.argumentIntArray(0), history)) {
            result.fail("your load method changed the old history to " + Values.list(state.argumentIntArray(0)) + "; a warehouse never edits old data: build a new list and leave history as it was");
            return;
        }
        if (got == null || !Arrays.equals(got, want)) {
            result.fail("your load method returned " + (got == null ? "null" : Values.list(got)) + "; the right answer is " + Values.list(want)
                    + ": the old history, then the dollars, then each cents value divided by 100");
            return;
        }
        result.pass();
    }

    private static void judgeTotal(CaseState state, CheckResult result) {
        if (!state.call().name().equals(TOTAL)) {
            result.pass();
            return;
        }
        int[] history = state.call().args().get(0).intArray();
        int[] want = totalsOf(history);
        int[] got = state.returnedIntArray();
        if (!Arrays.equals(state.argumentIntArray(0), history)) {
            result.fail("your runningTotal method changed the old history to " + Values.list(state.argumentIntArray(0)) + "; a warehouse never edits old data: build a new list and leave history as it was");
            return;
        }
        if (got != null && Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your runningTotal method returned " + (got == null ? "null" : Values.list(got)) + "; the right answer is " + Values.list(want)
                + ": place i holds the history added up from place 0 to place i");
    }
}
