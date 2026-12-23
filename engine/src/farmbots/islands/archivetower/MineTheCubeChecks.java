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
import java.util.List;

/**
 * mine-the-cube (Archive Tower, IB A3.4.3 OLAP and data mining): sales[shop][month]. The player writes
 * {@code int slice(int[][] sales, int month)} (the month's total over all shops), {@code int rollUp(int[][] sales,
 * int shop)} (the shop's total over all months) and {@code int countAnomalies(int[] values, int maxGap)} (how many
 * values lie more than maxGap from the whole-number average). The harness calls each method itself (wrapper none):
 * case i calls METHODS.get(i % 3) and each check judges only its own method's cases. The table has 2 to 3 shops and
 * 4 to 6 months, so it is never square (a swapped index reads the wrong cell or runs off the table). No value lies
 * exactly maxGap from the average: maxGap goes up by 1 until none does.
 *
 * <p>Rounds (case index / 3), the same shape on every seed: for countAnomalies round 0 has no anomaly (all values
 * close to each other), round 1 has 1 and round 2 has 2; the other rounds draw 0 to 2 anomalies.
 */
public final class MineTheCubeChecks implements ObjectiveChecks {
    private static final String SLICE = "slice";
    private static final String ROLL_UP = "rollUp";
    private static final String ANOMALIES = "countAnomalies";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(SLICE, ROLL_UP, ANOMALIES);

    private static int[][] table(CaseRng rng) {
        int shops = rng.nextInt(2, 4);
        int months = rng.nextInt(4, 7);
        int[][] sales = new int[shops][months];
        for (int s = 0; s < shops; s++) {
            for (int m = 0; m < months; m++) {
                sales[s][m] = rng.nextInt(0, 10);
            }
        }
        return sales;
    }

    private static int averageOf(int[] values) {
        int sum = 0;
        for (int value : values) {
            sum += value;
        }
        return sum / values.length;
    }

    private static int countOf(int[] values, int maxGap) {
        int average = averageOf(values);
        int total = 0;
        for (int value : values) {
            if (Math.abs(value - average) > maxGap) {
                total++;
            }
        }
        return total;
    }

    private static boolean onTheEdge(int[] values, int maxGap) {
        int average = averageOf(values);
        for (int value : values) {
            if (Math.abs(value - average) == maxGap) {
                return true;
            }
        }
        return false;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(SLICE)) {
            int[][] sales = table(rng);
            int month = rng.nextInt(sales[0].length);
            return new Case("the sales " + Values.grid(sales) + " and the month " + month, Plot.of(1, 1), Call.method(SLICE, Call.of(sales), Call.of(month)));
        }
        if (method.equals(ROLL_UP)) {
            int[][] sales = table(rng);
            int shop = rng.nextInt(sales.length);
            return new Case("the sales " + Values.grid(sales) + " and the shop " + shop, Plot.of(1, 1), Call.method(ROLL_UP, Call.of(sales), Call.of(shop)));
        }
        int length = rng.nextInt(6, 11);
        int odd = round == 0 ? 0 : round == 1 ? 1 : round == 2 ? 2 : rng.nextInt(0, 3);
        int[] values = new int[length];
        for (int i = 0; i < length; i++) {
            values[i] = rng.nextInt(20, 26);
        }
        for (int i = 0; i < odd; i++) {
            values[rng.nextInt(length)] = rng.nextBoolean() ? rng.nextInt(60, 100) : 0;
        }
        int maxGap = rng.nextInt(8, 14);
        while (onTheEdge(values, maxGap)) {
            maxGap++;
        }
        return new Case("the values " + Values.list(values) + " and the maxGap " + maxGap, Plot.of(1, 1),
                Call.method(ANOMALIES, Call.of(values), Call.of(maxGap)));
    }

    private static int sliceOf(int[][] sales, int month) {
        int total = 0;
        for (int[] row : sales) {
            total += row[month];
        }
        return total;
    }

    private static int rollUpOf(int[][] sales, int shop) {
        int total = 0;
        for (int sold : sales[shop]) {
            total += sold;
        }
        return total;
    }

    /** run.call.expected: the right total or count (an int), as judge computes it. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(SLICE)) {
            return sliceOf(kase.call().args().get(0).intGrid(), kase.call().args().get(1).intValue());
        }
        if (method.equals(ROLL_UP)) {
            return rollUpOf(kase.call().args().get(0).intGrid(), kase.call().args().get(1).intValue());
        }
        if (method.equals(ANOMALIES)) {
            return countOf(kase.call().args().get(0).intArray(), kase.call().args().get(1).intValue());
        }
        return null;
    }

    /** The shown test: the starter's own 2 shops by 3 months table and month 1, so the player adds 1 + 5 = 6. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[][] sales = {{3, 1, 4}, {2, 5, 1}};
        int month = 1;
        return new Case("the sales " + Values.grid(sales) + " and the month " + month, Plot.of(1, 1),
                Call.method(SLICE, Call.of(sales), Call.of(month)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("slice-right", "Wrong slice total", (state, result) -> judge(state, result, SLICE)),
                new Check("rollup-right", "Wrong roll up total", (state, result) -> judge(state, result, ROLL_UP)),
                new Check("anomaly-right", "Wrong anomaly count", (state, result) -> judge(state, result, ANOMALIES)));
    }

    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int want;
        String working;
        if (method.equals(SLICE)) {
            int[][] sales = state.call().args().get(0).intGrid();
            int month = state.call().args().get(1).intValue();
            want = sliceOf(sales, month);
            working = "a slice fixes month " + month + " and adds that column over all " + sales.length + " shops";
        } else if (method.equals(ROLL_UP)) {
            int[][] sales = state.call().args().get(0).intGrid();
            int shop = state.call().args().get(1).intValue();
            want = rollUpOf(sales, shop);
            working = "a roll up adds shop " + shop + " over all " + sales[shop].length + " months";
        } else {
            int[] values = state.call().args().get(0).intArray();
            int maxGap = state.call().args().get(1).intValue();
            want = countOf(values, maxGap);
            working = "the average is " + averageOf(values) + " and " + Values.count(want, "value lies", "values lie") + " more than " + maxGap + " away from it";
        }
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }
}
