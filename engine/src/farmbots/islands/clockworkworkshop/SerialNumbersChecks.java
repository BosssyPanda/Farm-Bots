package farmbots.islands.clockworkworkshop;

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
 * serial-numbers (Clockwork Workshop, IB B3.1.3 static and instance members): the player builds the class Robot in
 * Robot.java (a static count of robots built, an instance serial and charge, work, built and costOf). The
 * read-only driver Strategy.report(int[] charges, int[] jobs) builds one Robot per charge in order, calls
 * {@code work(Robot.costOf(jobs[i]))} on each, and returns {Robot.built(), then each robot's serial and charge}:
 * 1 + 2n numbers. The harness calls report itself (one HARNESS requiresMethod rule; wrapper none), so every case
 * calls report, and each case runs in a fresh program, so the count starts at 0. This class cannot see Robot: it
 * computes the right report (built = n, serials 1 to n, charge = max(0, charge - 3 * jobs)) from the arguments.
 *
 * <p>Charges are 0 to 60 and jobs 0 to 9. Rounds (case index), the same on every seed: round 0 builds one
 * robot with 0 jobs (the report is {1, 1, charge}); round 1 builds five robots (serials 1 to 5); round 2
 * builds one to three robots, the first with charge 0 and 1 to 9 jobs, so its work costs more than it has;
 * the other rounds build one to five robots at random.
 */
public final class SerialNumbersChecks implements ObjectiveChecks {
    private static final String RUN = "report";
    private static final int MOST_CHARGE = 60;
    private static final int MOST_JOBS = 9;
    private static final int MOST_ROBOTS = 5;
    private static final int COST_PER_JOB = 3;
    private static final int ONE_ROBOT_ROUND = 0;
    private static final int FIVE_ROBOTS_ROUND = 1;
    private static final int EMPTY_ROUND = 2;
    private static final int MOST_EMPTY_ROUND_ROBOTS = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int count;
        switch (index) {
            case ONE_ROBOT_ROUND:
                count = 1;
                break;
            case FIVE_ROBOTS_ROUND:
                count = MOST_ROBOTS;
                break;
            case EMPTY_ROUND:
                count = rng.nextInt(1, MOST_EMPTY_ROUND_ROBOTS + 1);
                break;
            default:
                count = rng.nextInt(1, MOST_ROBOTS + 1);
                break;
        }
        int[] charges = new int[count];
        int[] jobs = new int[count];
        for (int i = 0; i < count; i++) {
            charges[i] = rng.nextInt(MOST_CHARGE + 1);
            jobs[i] = rng.nextInt(MOST_JOBS + 1);
        }
        if (index == ONE_ROBOT_ROUND) {
            charges[0] = rng.nextInt(1, MOST_CHARGE + 1);
            jobs[0] = 0;
        } else if (index == EMPTY_ROUND) {
            charges[0] = 0;
            jobs[0] = rng.nextInt(1, MOST_JOBS + 1);
        }
        return new Case("the charges " + Values.list(charges) + " and jobs " + Values.list(jobs), Plot.of(1, 1),
                Call.method(RUN, Call.of(charges), Call.of(jobs)));
    }

    /** The right report: {built, serial 1, charge 1, serial 2, charge 2, ...}. */
    private static int[] expected(int[] charges, int[] jobs) {
        int[] report = new int[1 + 2 * charges.length];
        report[0] = charges.length;
        for (int i = 0; i < charges.length; i++) {
            report[1 + 2 * i] = i + 1;
            report[2 + 2 * i] = Math.max(0, charges[i] - COST_PER_JOB * jobs[i]);
        }
        return report;
    }

    /** The shown test: three robots built in a row with different charges and jobs, so serials run 1 to 3 and each charge drops by 3 per job. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] charges = {20, 15, 30};
        int[] jobs = {2, 1, 3};
        return new Case("the charges " + Values.list(charges) + " and jobs " + Values.list(jobs), Plot.of(1, 1),
                Call.method(RUN, Call.of(charges), Call.of(jobs)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("robots-right", "Wrong robot report", SerialNumbersChecks::robotsRight));
    }

    /** report reports the count built, then each robot's serial number and charge. */
    private static void robotsRight(CaseState state, CheckResult result) {
        int[] charges = state.call().args().get(0).intArray();
        int[] jobs = state.call().args().get(1).intArray();
        int[] want = expected(charges, jobs);
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your report method returned null; the right answer is " + Values.list(want)
                    + ": the count built, then each robot's serial and charge");
            return;
        }
        if (got.length != want.length) {
            result.fail("your report method returned " + Values.list(got) + ", a list of " + got.length + " numbers; the right answer is "
                    + Values.list(want) + ": the count built, then each robot's serial and charge");
            return;
        }
        for (int j = 0; j < want.length; j++) {
            if (got[j] == want[j]) {
                continue;
            }
            int robot = (j + 1) / 2;
            String reason;
            String what;
            if (j == 0) {
                what = "the count of robots built";
                reason = "built() counts every robot built, and " + Values.count(want[0], "robot was", "robots were") + " built";
            } else if (j % 2 == 1) {
                what = "robot " + robot + "'s serial";
                reason = "the first robot built gets serial 1, the next 2 and so on, and each robot keeps its own serial";
            } else {
                what = "robot " + robot + "'s charge";
                reason = "it started with " + charges[robot - 1] + " and its " + Values.count(jobs[robot - 1], "job costs", "jobs cost")
                        + " " + COST_PER_JOB * jobs[robot - 1] + " charge, and charge never goes below 0";
            }
            result.fail("your report method reported " + what + " as " + got[j] + "; the right value is " + want[j] + ": " + reason);
            return;
        }
        result.pass();
    }
}
