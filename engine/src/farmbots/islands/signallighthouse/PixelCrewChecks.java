package farmbots.islands.signallighthouse;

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
 * pixel-crew (Signal Lighthouse, IB A1.1.2 the role of a GPU): a GPU has many cores, and in every round each core
 * brightens 1 pixel, all cores at the same time. The player writes {@code int countRounds(int pixels, int cores)}
 * (the rounds needed, rounded up), {@code int busyCores(int pixels, int cores, int round)} (the cores working in that
 * round, rounds counted from 1, 0 after the last round) and {@code int[] brighten(int[] pixels, int amount)} (the
 * same job on every pixel). The harness calls each method itself (wrapper none): case i calls METHODS.get(i % 3),
 * and each check judges only its own method's cases. Every case has at least 1 pixel and 1 core.
 *
 * <p>Rounds (case index / 3), the same shape on every seed. countRounds: round 0 divides exactly, round 1 has fewer
 * pixels than cores (1 round), round 2 has 1 core, round 3 leaves exactly 1 pixel over, the rest are random.
 * busyCores: rounds 0 and 3 ask for a full round (round 3 is also the last), round 1 for the partly filled last round,
 * round 2 for a round after the last one, the rest are random. brighten: random lists of 3 to 8 pixels, and the list it is given must stay as it was.
 */
public final class PixelCrewChecks implements ObjectiveChecks {
    private static final String ROUNDS = "countRounds";
    private static final String BUSY = "busyCores";
    private static final String BRIGHTEN = "brighten";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(ROUNDS, BUSY, BRIGHTEN);

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(ROUNDS)) {
            int cores = rng.nextInt(2, 8);
            int pixels = rng.nextInt(5, 40);
            if (round == 0) {
                pixels = cores * rng.nextInt(1, 7);
            } else if (round == 1) {
                cores = rng.nextInt(3, 9);
                pixels = rng.nextInt(1, cores);
            } else if (round == 2) {
                cores = 1;
                pixels = rng.nextInt(2, 11);
            } else if (round == 3) {
                cores = rng.nextInt(2, 7);
                pixels = cores * rng.nextInt(1, 6) + 1;
            }
            return new Case(pixels + " pixels and " + cores + " cores", Plot.of(1, 1), Call.method(ROUNDS, Call.of(pixels), Call.of(cores)));
        }
        if (method.equals(BUSY)) {
            int cores = rng.nextInt(2, 7);
            int full = rng.nextInt(2, 6);
            int pixels = rng.nextInt(1, 31);
            int which = rng.nextInt(1, roundsOf(pixels, cores) + 2);
            if (round == 0 || round == 1 || round == 2) {
                pixels = cores * full + rng.nextInt(1, cores);
                which = round == 0 ? rng.nextInt(1, full + 1) : round == 1 ? full + 1 : full + 1 + rng.nextInt(1, 3);
            } else if (round == 3) {
                pixels = cores * full;
                which = full;
            }
            return new Case(pixels + " pixels, " + cores + " cores, round " + which, Plot.of(1, 1),
                    Call.method(BUSY, Call.of(pixels), Call.of(cores), Call.of(which)));
        }
        int n = rng.nextInt(3, 9);
        int[] pixels = new int[n];
        for (int i = 0; i < n; i++) {
            pixels[i] = rng.nextInt(0, 10);
        }
        int amount = rng.nextInt(1, 6);
        return new Case("the pixels " + Values.list(pixels) + " and amount " + amount, Plot.of(1, 1),
                Call.method(BRIGHTEN, Call.of(pixels), Call.of(amount)));
    }

    private static int roundsOf(int pixels, int cores) {
        return (pixels + cores - 1) / cores;
    }

    private static int busyOf(int pixels, int cores, int round) {
        int left = pixels - cores * (round - 1);
        if (left <= 0) {
            return 0;
        }
        return Math.min(left, cores);
    }

    private static int[] brightenOf(int[] pixels, int amount) {
        int[] result = new int[pixels.length];
        for (int i = 0; i < pixels.length; i++) {
            result[i] = pixels[i] + amount;
        }
        return result;
    }

    /** run.call.expected: the rounds or the busy cores (an int), or the brightened pixels (an int[]). */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(ROUNDS)) {
            return roundsOf(kase.call().args().get(0).intValue(), kase.call().args().get(1).intValue());
        }
        if (method.equals(BUSY)) {
            return busyOf(kase.call().args().get(0).intValue(), kase.call().args().get(1).intValue(), kase.call().args().get(2).intValue());
        }
        return brightenOf(kase.call().args().get(0).intArray(), kase.call().args().get(1).intValue());
    }

    /** The shown test is the example of the task text: 10 pixels on 4 cores, where the 2 left over need 1 more round. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int pixels = 10;
        int cores = 4;
        return new Case(pixels + " pixels and " + cores + " cores", Plot.of(1, 1),
                Call.method(ROUNDS, Call.of(pixels), Call.of(cores)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("rounds-right", "Wrong number of rounds", PixelCrewChecks::judgeRounds),
                new Check("busy-right", "Wrong number of busy cores", PixelCrewChecks::judgeBusy),
                new Check("brighten-right", "Wrong brightened pixels", PixelCrewChecks::judgeBrighten));
    }

    private static void judgeRounds(CaseState state, CheckResult result) {
        if (!state.call().name().equals(ROUNDS)) {
            result.pass();
            return;
        }
        int pixels = state.call().args().get(0).intValue();
        int cores = state.call().args().get(1).intValue();
        int want = roundsOf(pixels, cores);
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        String detail = "your countRounds method returned " + state.returnedInt()
                + "; the right answer is " + want + ": each round brightens " + cores + " pixels";
        if (pixels % cores != 0) {
            detail += ", and the " + (pixels % cores) + " pixels left over need 1 more round";
        }
        result.fail(detail);
    }

    private static void judgeBusy(CaseState state, CheckResult result) {
        if (!state.call().name().equals(BUSY)) {
            result.pass();
            return;
        }
        int pixels = state.call().args().get(0).intValue();
        int cores = state.call().args().get(1).intValue();
        int round = state.call().args().get(2).intValue();
        int want = busyOf(pixels, cores, round);
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        int left = Math.max(0, pixels - cores * (round - 1));
        result.fail("your busyCores method returned " + state.returnedInt() + "; round "
                + round + " starts with " + left + " pixels left, so the right answer is " + want);
    }

    private static void judgeBrighten(CaseState state, CheckResult result) {
        if (!state.call().name().equals(BRIGHTEN)) {
            result.pass();
            return;
        }
        int[] pixels = state.call().args().get(0).intArray();
        int amount = state.call().args().get(1).intValue();
        int[] want = brightenOf(pixels, amount);
        if (!Arrays.equals(state.argumentIntArray(0), pixels)) {
            result.fail("your brighten method changed the original list to " + Values.list(state.argumentIntArray(0)) + ". Make a new list and leave pixels as it was");
            return;
        }
        int[] got = state.returnedIntArray();
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your brighten method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                + ": every entry is the matching pixel plus " + amount);
    }
}
