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
 * mill-schedule (Windmill Works, IB A1.3.3 scheduling): jobs wait for the one millstone, all arriving at time 0
 * in index order. The player's Strategy declares {@code int[] fcfsWait(int[] minutes)} (first come, first
 * served: each job's waiting time before it starts), {@code int[] roundRobinFinish(int[] minutes, int slice)}
 * (jobs take turns in index order, up to slice minutes a turn, finished jobs skipped; the time each job
 * finishes) and {@code int[] priorityOrder(int[] priority)} (the job indexes in running order: highest priority
 * number first, equal priorities in index order). The harness calls each method itself (wrapper none): case i
 * calls fcfsWait, roundRobinFinish or priorityOrder when i % 3 is 0, 1 or 2; 8 cases each. Jobs: 1 to 6;
 * minutes 1 to 9; slice 1 to 4 (except round 1 of roundRobinFinish); priority 1 to 5.
 *
 * <p>Rounds (case index / 3), the same shape on every seed. fcfsWait: round 0 one job, round 1 six jobs.
 * roundRobinFinish: round 0 one job; round 1 a slice as long as the longest job (every job finishes in its
 * first turn); round 2 slice 1; round 3 three or four jobs of equal length. priorityOrder: round 0 one job; round 1
 * all priorities equal (index order); round 2 priorities strictly rising (the order is reversed). The other
 * rounds are random.
 */
public final class MillScheduleChecks implements ObjectiveChecks {
    private static final String FCFS = "fcfsWait";
    private static final String ROUND_ROBIN = "roundRobinFinish";
    private static final String PRIORITY = "priorityOrder";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(FCFS, ROUND_ROBIN, PRIORITY);
    private static final int MOST_JOBS = 6;
    private static final int MOST_MINUTES = 9;
    private static final int MOST_SLICE = 4;
    private static final int MOST_PRIORITY = 5;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(FCFS)) {
            int[] minutes = minutes(rng, round == 0 ? 1 : round == 1 ? MOST_JOBS : rng.nextInt(1, MOST_JOBS + 1));
            return new Case("jobs of " + Values.list(minutes) + " minutes", Plot.of(1, 1), Call.method(FCFS, Call.of(minutes)));
        }
        if (method.equals(ROUND_ROBIN)) {
            return roundRobinCase(rng, round);
        }
        int[] priority = priorities(rng, round);
        return new Case("the priorities " + Values.list(priority), Plot.of(1, 1), Call.method(PRIORITY, Call.of(priority)));
    }

    private static Case roundRobinCase(CaseRng rng, int round) {
        int[] minutes;
        int slice = rng.nextInt(1, MOST_SLICE + 1);
        switch (round) {
            case 0:
                minutes = minutes(rng, 1);
                break;
            case 1:
                minutes = minutes(rng, rng.nextInt(2, MOST_JOBS + 1));
                slice = longest(minutes);
                break;
            case 2:
                minutes = minutes(rng, rng.nextInt(2, MOST_JOBS + 1));
                slice = 1;
                break;
            case 3: {
                int jobs = rng.nextInt(3, 5);
                int each = rng.nextInt(1, MOST_MINUTES + 1);
                minutes = new int[jobs];
                for (int i = 0; i < jobs; i++) {
                    minutes[i] = each;
                }
                break;
            }
            default:
                minutes = minutes(rng, rng.nextInt(1, MOST_JOBS + 1));
                break;
        }
        return new Case("jobs of " + Values.list(minutes) + " minutes and the slice " + slice, Plot.of(1, 1),
                Call.method(ROUND_ROBIN, Call.of(minutes), Call.of(slice)));
    }

    private static int[] minutes(CaseRng rng, int jobs) {
        int[] minutes = new int[jobs];
        for (int i = 0; i < jobs; i++) {
            minutes[i] = rng.nextInt(1, MOST_MINUTES + 1);
        }
        return minutes;
    }

    private static int longest(int[] minutes) {
        int best = minutes[0];
        for (int i = 1; i < minutes.length; i++) {
            if (minutes[i] > best) {
                best = minutes[i];
            }
        }
        return best;
    }

    private static int[] priorities(CaseRng rng, int round) {
        int[] priority;
        switch (round) {
            case 0:
                priority = new int[] {rng.nextInt(1, MOST_PRIORITY + 1)};
                break;
            case 1: {
                priority = new int[rng.nextInt(2, MOST_JOBS + 1)];
                int same = rng.nextInt(1, MOST_PRIORITY + 1);
                for (int i = 0; i < priority.length; i++) {
                    priority[i] = same;
                }
                break;
            }
            case 2: {
                priority = new int[rng.nextInt(2, MOST_PRIORITY + 1)];
                int first = rng.nextInt(1, MOST_PRIORITY + 2 - priority.length);
                for (int i = 0; i < priority.length; i++) {
                    priority[i] = first + i;
                }
                break;
            }
            default:
                priority = new int[rng.nextInt(1, MOST_JOBS + 1)];
                for (int i = 0; i < priority.length; i++) {
                    priority[i] = rng.nextInt(1, MOST_PRIORITY + 1);
                }
                break;
        }
        return priority;
    }

    /** Each job waits for the total of the jobs before it. */
    private static int[] fcfs(int[] minutes) {
        int[] waits = new int[minutes.length];
        int clock = 0;
        for (int i = 0; i < minutes.length; i++) {
            waits[i] = clock;
            clock += minutes[i];
        }
        return waits;
    }

    /** Round robin: turns in index order, up to slice minutes each, finished jobs skipped. */
    private static int[] roundRobin(int[] minutes, int slice) {
        int[] left = new int[minutes.length];
        for (int i = 0; i < minutes.length; i++) {
            left[i] = minutes[i];
        }
        int[] finish = new int[minutes.length];
        int unfinished = minutes.length;
        int clock = 0;
        while (unfinished > 0) {
            for (int i = 0; i < minutes.length; i++) {
                if (left[i] > 0) {
                    int run = Math.min(slice, left[i]);
                    clock += run;
                    left[i] -= run;
                    if (left[i] == 0) {
                        finish[i] = clock;
                        unfinished--;
                    }
                }
            }
        }
        return finish;
    }

    /** Highest priority number first; the first unused job wins a tie. */
    private static int[] priorityOrder(int[] priority) {
        int[] order = new int[priority.length];
        boolean[] used = new boolean[priority.length];
        for (int place = 0; place < priority.length; place++) {
            int best = -1;
            for (int i = 0; i < priority.length; i++) {
                if (!used[i] && (best < 0 || priority[i] > priority[best])) {
                    best = i;
                }
            }
            used[best] = true;
            order[place] = best;
        }
        return order;
    }

    /** Shows the first come, first served example of the task: 3 jobs of 5, 3 and 2 minutes wait 0, 5 and 8. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] minutes = {5, 3, 2};
        return new Case("jobs of " + Values.list(minutes) + " minutes", Plot.of(1, 1), Call.method(FCFS, Call.of(minutes)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("fcfs-right", "Wrong waiting times", MillScheduleChecks::fcfsRight),
                new Check("round-robin-right", "Wrong finish times", MillScheduleChecks::roundRobinRight),
                new Check("priority-right", "Wrong running order", MillScheduleChecks::priorityRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /**
     * Passes when got equals want; otherwise fails with a message that names the first place that differs.
     * The reason ends the sentence.
     */
    private static void compare(String method, int[] got, int[] want, String reason, CheckResult result) {
        if (got == null) {
            result.fail("your " + method + " method returned null; the right answer is " + Values.list(want) + ": " + reason);
            return;
        }
        if (got.length != want.length) {
            result.fail("your " + method + " method returned " + Values.list(got) + " with " + got.length
                    + " numbers; the right answer is " + Values.list(want) + " with " + want.length + ": return one number for each job");
            return;
        }
        for (int i = 0; i < want.length; i++) {
            if (got[i] != want[i]) {
                result.fail("your " + method + " method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                        + ": the first difference is at place " + i + ", where the right number is " + want[i] + " and yours is " + got[i]
                        + "; " + reason);
                return;
            }
        }
        result.pass();
    }

    /** fcfsWait: each job waits for the total of the jobs before it. */
    private static void fcfsRight(CaseState state, CheckResult result) {
        if (!judges(state, FCFS, result)) {
            return;
        }
        int[] minutes = state.call().args().get(0).intArray();
        compare(FCFS, state.returnedIntArray(), fcfs(minutes),
                "job i waits for the minutes of every job before it, and job 0 waits 0", result);
    }

    /** roundRobinFinish: the time each job finishes when the jobs take turns of up to slice minutes. */
    private static void roundRobinRight(CaseState state, CheckResult result) {
        if (!judges(state, ROUND_ROBIN, result)) {
            return;
        }
        int[] minutes = state.call().args().get(0).intArray();
        int slice = state.call().args().get(1).intValue();
        compare(ROUND_ROBIN, state.returnedIntArray(), roundRobin(minutes, slice),
                "each turn runs a job for up to " + slice + " minutes, then the next job that is not finished goes", result);
    }

    /** priorityOrder: job indexes, highest priority first, equal priorities in index order. */
    private static void priorityRight(CaseState state, CheckResult result) {
        if (!judges(state, PRIORITY, result)) {
            return;
        }
        int[] priority = state.call().args().get(0).intArray();
        compare(PRIORITY, state.returnedIntArray(), priorityOrder(priority),
                "the highest priority number runs first, and equal priorities run in index order", result);
    }
}
