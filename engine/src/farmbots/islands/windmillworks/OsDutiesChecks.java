package farmbots.islands.windmillworks;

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
 * os-duties (Windmill Works, IB A1.3.2 the functions of an operating system): three duties as three methods.
 * {@code boolean allowed(int userLevel, int fileLevel)} is security (the user's level is at least the file's),
 * {@code int usage(int[] owner, int[] minutes, int userId)} is accounting (the minutes that user userId ran) and
 * {@code int firstFit(int[] holes, int size)} is memory management (the index of the first hole of at least size
 * units, or -1). The harness calls each method itself (wrapper none): case i calls METHODS.get(i % 3) and each
 * check judges only its own method's cases.
 *
 * <p>Rounds (case index / 3), the same shape on every seed. allowed: equal levels (true, so a strict test fails),
 * the user above, the user below, then random. usage: a user with several jobs, a user with no job (0), a user
 * with exactly 1 job, then random. firstFit: a too-small hole, then a bigger fitting hole, then an exact fit
 * (so a best-fit or last-fit answer fails), an exact fit that is the only fitting hole, no hole fits (-1), then
 * random.
 */
public final class OsDutiesChecks implements ObjectiveChecks {
    private static final String ALLOWED = "allowed";
    private static final String USAGE = "usage";
    private static final String FIT = "firstFit";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(ALLOWED, USAGE, FIT);

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(ALLOWED)) {
            return allowedCase(rng, round);
        }
        if (method.equals(USAGE)) {
            return usageCase(rng, round);
        }
        return fitCase(rng, round);
    }

    private static Case allowedCase(CaseRng rng, int round) {
        int file = rng.nextInt(1, 5);
        int user;
        if (round == 0) {
            user = file;
        } else if (round == 1) {
            user = file + rng.nextInt(1, 4);
        } else if (round == 2) {
            user = file - rng.nextInt(1, 4);
        } else {
            user = rng.nextInt(0, 6);
            file = rng.nextInt(0, 6);
        }
        return new Case("a user of level " + user + " and a file of level " + file, Plot.of(1, 1), Call.method(ALLOWED, Call.of(user), Call.of(file)));
    }

    private static Case usageCase(CaseRng rng, int round) {
        int jobs = rng.nextInt(5, 9);
        int[] owner = new int[jobs];
        int[] minutes = new int[jobs];
        for (int i = 0; i < jobs; i++) {
            owner[i] = rng.nextInt(0, 3);
            minutes[i] = rng.nextInt(1, 10);
        }
        int userId = rng.nextInt(0, 4);
        if (round == 0) {
            owner[1] = owner[0];
            owner[2] = owner[0];
            userId = owner[0];
        } else if (round == 1) {
            userId = 3;
        } else if (round == 2) {
            for (int i = 0; i < jobs; i++) {
                owner[i] = i == 0 ? 3 : owner[i] % 3;
            }
            userId = 3;
        }
        String label = "the owners " + Values.list(owner) + ", the minutes " + Values.list(minutes) + " and userId " + userId;
        return new Case(label, Plot.of(1, 1), Call.method(USAGE, Call.of(owner), Call.of(minutes), Call.of(userId)));
    }

    private static Case fitCase(CaseRng rng, int round) {
        int count = rng.nextInt(3, 7);
        int size = rng.nextInt(4, 8);
        int[] holes = new int[count];
        for (int i = 0; i < count; i++) {
            holes[i] = rng.nextInt(1, 10);
        }
        if (round == 0) {
            holes[0] = size - 1;
            holes[1] = size + rng.nextInt(2, 4);
            holes[2] = size;
        } else if (round == 1) {
            for (int i = 0; i < count; i++) {
                holes[i] = rng.nextInt(1, size);
            }
            holes[rng.nextInt(count)] = size;
        } else if (round == 2) {
            for (int i = 0; i < count; i++) {
                holes[i] = rng.nextInt(1, size);
            }
        }
        return new Case("the holes " + Values.list(holes) + " and the size " + size, Plot.of(1, 1), Call.method(FIT, Call.of(holes), Call.of(size)));
    }

    private static int usageOf(int[] owner, int[] minutes, int userId) {
        int total = 0;
        for (int i = 0; i < minutes.length; i++) {
            if (owner[i] == userId) {
                total += minutes[i];
            }
        }
        return total;
    }

    private static int fitOf(int[] holes, int size) {
        for (int i = 0; i < holes.length; i++) {
            if (holes[i] >= size) {
                return i;
            }
        }
        return -1;
    }

    /** run.call.expected: the right flag or number, as the checks compute it. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        List<Call.Arg> args = kase.call().args();
        if (method.equals(ALLOWED)) {
            return args.get(0).intValue() >= args.get(1).intValue();
        }
        if (method.equals(USAGE)) {
            return usageOf(args.get(0).intArray(), args.get(1).intArray(), args.get(2).intValue());
        }
        if (method.equals(FIT)) {
            return fitOf(args.get(0).intArray(), args.get(1).intValue());
        }
        return null;
    }

    /** Shows the example of the task: a user of level 2 may open a file of level 2 (at least is enough). */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int user = 2;
        int file = 2;
        return new Case("a user of level " + user + " and a file of level " + file, Plot.of(1, 1),
                Call.method(ALLOWED, Call.of(user), Call.of(file)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("allowed-right", "Wrong security answer", OsDutiesChecks::judgeAllowed),
                new Check("usage-right", "Wrong minutes used", OsDutiesChecks::judgeUsage),
                new Check("fit-right", "Wrong hole", OsDutiesChecks::judgeFit));
    }

    private static void judgeAllowed(CaseState state, CheckResult result) {
        if (!state.call().name().equals(ALLOWED)) {
            result.pass();
            return;
        }
        int user = state.call().args().get(0).intValue();
        int file = state.call().args().get(1).intValue();
        boolean want = user >= file;
        if (state.returnedBoolean() == want) {
            result.pass();
            return;
        }
        result.fail("your allowed method returned " + !want + "; the user has level " + user + " and the file has level " + file
                + ", so the user is " + (want ? "" : "not ") + "at least as high and the right answer is " + want);
    }

    private static void judgeUsage(CaseState state, CheckResult result) {
        if (!state.call().name().equals(USAGE)) {
            result.pass();
            return;
        }
        int[] owner = state.call().args().get(0).intArray();
        int[] minutes = state.call().args().get(1).intArray();
        int userId = state.call().args().get(2).intValue();
        int want = usageOf(owner, minutes, userId);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your usage method returned " + got + "; the right answer is " + want + ": add the minutes of only the jobs that user "
                + userId + " ran, and 0 when that user ran none");
    }

    private static void judgeFit(CaseState state, CheckResult result) {
        if (!state.call().name().equals(FIT)) {
            result.pass();
            return;
        }
        int[] holes = state.call().args().get(0).intArray();
        int size = state.call().args().get(1).intValue();
        int want = fitOf(holes, size);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your firstFit method returned " + got + "; the right answer is " + want
                + ": look at the holes in order and take the first one that is at least " + size + " big, or -1 when none is");
    }
}
