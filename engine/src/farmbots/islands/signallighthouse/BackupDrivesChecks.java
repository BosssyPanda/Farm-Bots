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
import java.util.List;

/**
 * backup-drives (Signal Lighthouse, IB A1.1.7 secondary storage): file sizes and capacities are whole GB. The player
 * writes {@code int filesThatFit(int[] sizes, int capacity)} (the files go on 1 drive in order; a file is saved when
 * it still fits in the free space, else it is skipped and later smaller files can still be saved), {@code int
 * drivesNeeded(int[] sizes, int capacity)} (when the next file does not fit a new drive starts with it, and the drive
 * before is never used again) and {@code int copySeconds(int size, int speed)} (size / speed, a part of a second counts
 * as a whole one). The harness calls each method itself (wrapper none): case i calls METHODS.get(i % 3), and each check
 * judges only its own method's cases. Every case has at least 1 file, and every file is at most the capacity.
 *
 * <p>Rounds (case index / 3), the same shape on every seed. filesThatFit and drivesNeeded: round 0 has files that
 * all fit on 1 drive, round 1 has a big file in the middle that does not fit and a small one after it, round 2 fills
 * the drive exactly (a test written with "less than" fails), round 3 is the pattern 5, 7, 5 on capacity 10 (a
 * first-fit placement gets another count than the rule). copySeconds: round 0 divides exactly, round 1 leaves a part
 * of a second, round 2 has a file smaller than the speed (1 second). The other rounds are random.
 */
public final class BackupDrivesChecks implements ObjectiveChecks {
    private static final String FIT = "filesThatFit";
    private static final String DRIVES = "drivesNeeded";
    private static final String SECONDS = "copySeconds";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(FIT, DRIVES, SECONDS);

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(SECONDS)) {
            int speed = rng.nextInt(1, 21);
            int size = rng.nextInt(1, 101);
            if (round == 0) {
                size = speed * rng.nextInt(1, 11);
            } else if (round == 1) {
                speed = rng.nextInt(2, 21);
                size = speed * rng.nextInt(1, 11) + rng.nextInt(1, speed);
            } else if (round == 2) {
                speed = rng.nextInt(2, 21);
                size = rng.nextInt(1, speed);
            }
            return new Case(size + " GB at " + speed + " GB per second", Plot.of(1, 1), Call.method(SECONDS, Call.of(size), Call.of(speed)));
        }
        int capacity = rng.nextInt(10, 21);
        int n = rng.nextInt(4, 9);
        int[] sizes = new int[n];
        for (int i = 0; i < n; i++) {
            sizes[i] = rng.nextInt(1, capacity);
        }
        if (round == 0) {
            for (int i = 0; i < n; i++) {
                sizes[i] = rng.nextInt(1, capacity / n + 1);
            }
        } else if (round == 1) {
            capacity = 10;
            sizes = new int[] {rng.nextInt(2, 5), 9, rng.nextInt(1, 4), rng.nextInt(1, 3)};
        } else if (round == 2) {
            capacity = rng.nextInt(10, 21);
            int first = rng.nextInt(1, capacity);
            sizes = new int[] {first, capacity - first, rng.nextInt(1, capacity)};
        } else if (round == 3) {
            capacity = 10;
            sizes = new int[] {5, 7, 5};
        }
        return new Case("the sizes " + Values.list(sizes) + " and capacity " + capacity, Plot.of(1, 1),
                Call.method(method, Call.of(sizes), Call.of(capacity)));
    }

    private static int fitOf(int[] sizes, int capacity) {
        int used = 0;
        int saved = 0;
        for (int size : sizes) {
            if (used + size <= capacity) {
                used += size;
                saved++;
            }
        }
        return saved;
    }

    private static int drivesOf(int[] sizes, int capacity) {
        int drives = 1;
        int used = 0;
        for (int size : sizes) {
            if (used + size > capacity) {
                drives++;
                used = 0;
            }
            used += size;
        }
        return drives;
    }

    private static int secondsOf(int size, int speed) {
        return (size + speed - 1) / speed;
    }

    /** run.call.expected: the files saved, the drives used or the seconds (an int). */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(SECONDS)) {
            return secondsOf(kase.call().args().get(0).intValue(), kase.call().args().get(1).intValue());
        }
        int[] sizes = kase.call().args().get(0).intArray();
        int capacity = kase.call().args().get(1).intValue();
        return method.equals(FIT) ? fitOf(sizes, capacity) : drivesOf(sizes, capacity);
    }

    /** The shown test is the example of the task text: the file of 5 GB is skipped, and the 2 GB file after it still fits. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] sizes = {4, 3, 5, 2};
        int capacity = 10;
        return new Case("the sizes " + Values.list(sizes) + " and capacity " + capacity, Plot.of(1, 1),
                Call.method(FIT, Call.of(sizes), Call.of(capacity)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("fit-right", "Wrong number of files that fit", (state, result) -> judge(state, result, FIT)),
                new Check("drives-right", "Wrong number of drives", (state, result) -> judge(state, result, DRIVES)),
                new Check("seconds-right", "Wrong copy time", (state, result) -> judge(state, result, SECONDS)));
    }

    /** Judges the cases of one method; a case that called another method passes. */
    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int want;
        String working;
        if (method.equals(SECONDS)) {
            int size = state.call().args().get(0).intValue();
            int speed = state.call().args().get(1).intValue();
            want = secondsOf(size, speed);
            working = size + " GB at " + speed + " GB per second is " + (size / speed) + " seconds and " + (size % speed) + " GB left over, and a part of a second counts as a whole second";
        } else {
            int[] sizes = state.call().args().get(0).intArray();
            int capacity = state.call().args().get(1).intValue();
            want = method.equals(FIT) ? fitOf(sizes, capacity) : drivesOf(sizes, capacity);
            working = method.equals(FIT)
                    ? "a file is saved only when the used space plus its size is at most " + capacity + ", and a skipped file does not stop the later ones"
                    : "a new drive starts when the next file does not fit, and the drive before is never used again";
        }
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + state.returnedInt() + "; the right answer is " + want + ": " + working);
    }
}
