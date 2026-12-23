package farmbots.islands.markettown;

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
 * clamp-the-signal (Market Town, IB B2.2.2 arrays, changing an array in place): the player's Strategy declares
 * int clamp(int[] signal), and the harness calls it itself (wrapper none) with each case's signal. v1 read the
 * signal through farm.signal(), which no longer exists; the signal is now the method's argument, and the harness
 * reads the same array back after the call (CaseState.argumentIntArray). clamp must change that array: every
 * value above 2000 becomes 2000 and every value below -2000 becomes -2000. It returns how many values it changed.
 *
 * <p>Cases, the same on every seed: case 0 is one loud value and case 1 twelve values (the extremes); case 2
 * holds 2000 and -2000, which stay, beside 2001 and -2001, which change, so a test of >= 2000 fails; case 3 is
 * all in range (nothing changes) and case 4 all out of range; cases 5 and 6 put the only loud value last and
 * first, so a loop that skips either fails; the other cases mix values from -4000 to 4000, about a third of them
 * out of range.
 */
public final class ClampTheSignalChecks implements ObjectiveChecks {
    private static final String CLAMP = "clamp";
    private static final int LIMIT = 2000;
    private static final int LOUDEST = 4000;
    private static final int MOST_VALUES = 12;
    private static final int ONE_VALUE_CASE = 0;
    private static final int MOST_VALUES_CASE = 1;
    private static final int EDGES_CASE = 2;
    private static final int ALL_QUIET_CASE = 3;
    private static final int ALL_LOUD_CASE = 4;
    private static final int LAST_LOUD_CASE = 5;
    private static final int FIRST_LOUD_CASE = 6;
    /** In a mixed signal, one value in LOUD_SHARE is out of range on average. */
    private static final int LOUD_SHARE = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int[] signal = signal(rng, index);
        return new Case("the signal " + Values.list(signal), Plot.of(signal.length, 1), Call.method(CLAMP, Call.of(signal)));
    }

    private static int[] signal(CaseRng rng, int index) {
        switch (index) {
            case ONE_VALUE_CASE:
                return new int[] {loud(rng)};
            case MOST_VALUES_CASE:
                return mixed(rng, MOST_VALUES);
            case EDGES_CASE: {
                int[] signal = mixed(rng, rng.nextInt(4, MOST_VALUES + 1));
                int[] order = new int[signal.length];
                for (int i = 0; i < order.length; i++) {
                    order[i] = i;
                }
                int[] spots = rng.shuffle(order);
                signal[spots[0]] = LIMIT;
                signal[spots[1]] = -LIMIT;
                signal[spots[2]] = LIMIT + 1;
                signal[spots[3]] = -LIMIT - 1;
                return signal;
            }
            case ALL_QUIET_CASE:
            case LAST_LOUD_CASE:
            case FIRST_LOUD_CASE: {
                int[] signal = new int[rng.nextInt(2, MOST_VALUES + 1)];
                for (int i = 0; i < signal.length; i++) {
                    signal[i] = quiet(rng);
                }
                if (index != ALL_QUIET_CASE) {
                    signal[index == LAST_LOUD_CASE ? signal.length - 1 : 0] = loud(rng);
                }
                return signal;
            }
            case ALL_LOUD_CASE: {
                int[] signal = new int[rng.nextInt(2, MOST_VALUES + 1)];
                for (int i = 0; i < signal.length; i++) {
                    signal[i] = loud(rng);
                }
                return signal;
            }
            default:
                return mixed(rng, rng.nextInt(2, MOST_VALUES + 1));
        }
    }

    /** A value from -2000 to 2000, the ends included. */
    private static int quiet(CaseRng rng) {
        return rng.nextInt(-LIMIT, LIMIT + 1);
    }

    /** A value from 2001 to 4000, or from -4000 to -2001. */
    private static int loud(CaseRng rng) {
        int size = rng.nextInt(LIMIT + 1, LOUDEST + 1);
        return rng.nextBoolean() ? size : -size;
    }

    private static int[] mixed(CaseRng rng, int length) {
        int[] signal = new int[length];
        for (int i = 0; i < length; i++) {
            signal[i] = rng.nextInt(LOUD_SHARE) == 0 ? loud(rng) : quiet(rng);
        }
        return signal;
    }

    /** run.call.expected: how many values lie outside -2000 to 2000, the count changesCounted judges. */
    @Override
    public Object expected(Case kase) {
        int loud = 0;
        for (int value : kase.call().args().get(0).intArray()) {
            if (value > LIMIT || value < -LIMIT) {
                loud++;
            }
        }
        return loud;
    }

    /** The shown signal: one value too high, one too low and one in range, so clamp changes 2. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] signal = {2500, -3000, 800};
        return new Case("the signal " + Values.list(signal), Plot.of(signal.length, 1), Call.method(CLAMP, Call.of(signal)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("signal-clamped", "Not clamped", ClampTheSignalChecks::signalClamped),
                new Check("changes-counted", "Wrong count", ClampTheSignalChecks::changesCounted));
    }

    /** The signal as the harness passed it in, before the call. */
    private static int[] before(CaseState state) {
        return state.call().args().get(0).intArray();
    }

    /** The array the harness passed holds every value pulled into range, and every other value as it was. */
    private static void signalClamped(CaseState state, CheckResult result) {
        int[] before = before(state);
        int[] after = state.argumentIntArray(0);
        for (int i = 0; i < before.length; i++) {
            int wanted = Math.max(-LIMIT, Math.min(LIMIT, before[i]));
            if (after[i] != wanted) {
                result.fail("after your clamp method ran, index " + i + " holds " + after[i] + " instead of " + wanted
                        + "; change the values in the array you were given: above 2000 becomes 2000, below -2000 becomes -2000, and the rest stay");
                return;
            }
        }
        result.pass();
    }

    /** clamp returns how many values were out of range, so how many it had to change. */
    private static void changesCounted(CaseState state, CheckResult result) {
        int loud = 0;
        for (int value : before(state)) {
            if (value > LIMIT || value < -LIMIT) {
                loud++;
            }
        }
        int got = state.returnedInt();
        if (got == loud) {
            result.pass();
            return;
        }
        result.fail("your clamp method returned " + got + ", but " + Values.count(loud, "value was", "values were")
                + " outside -2000 to 2000; count each value you change, and leave 2000 and -2000 as they are");
    }
}
