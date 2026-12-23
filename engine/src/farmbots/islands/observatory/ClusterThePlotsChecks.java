package farmbots.islands.observatory;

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
 * cluster-the-plots (Observatory, IB A4.3.4 clustering): plots lie along one road at positions points[i]
 * (0 to 100). The player writes the two halves of one k-means round: {@code int[] assign(int[] points, int[] centres)},
 * the index of the nearest centre for each point (smallest absolute difference, the lower index on a tie), and
 * {@code int[] update(int[] points, int[] groups, int k)}, the new centre of each group 0 to k - 1 (the sum of its
 * points divided by their count, whole-number division). Every group has at least one point. The harness calls
 * each method itself (wrapper none): case i calls assign when i is even and update when it is odd, 12 cases
 * each, and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 2), the same shape on every seed. assign: round 0 has every point nearest centre 0,
 * round 1 has a point exactly halfway between two centres (the lower index wins; the centres come in either
 * order), round 2 has three centres with points near each, round 3 has a point exactly on a centre. update:
 * round 0 has one point in each group, round 1 has a group of two points whose mean drops a remainder, round 2
 * has three groups. The other rounds are random: 2 to 10 points, 2 or 3 different centres from 0 to 100; for
 * update every point gets a random group, after the first k points are given the groups 0 to k - 1.
 */
public final class ClusterThePlotsChecks implements ObjectiveChecks {
    private static final String ASSIGN = "assign";
    private static final String UPDATE = "update";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(ASSIGN, UPDATE);
    private static final int MOST_POSITION = 100;
    private static final int FEWEST_POINTS = 2;
    private static final int MOST_POINTS = 10;
    private static final int NEAR_ZERO_ROUND = 0;
    private static final int HALFWAY_ROUND = 1;
    private static final int THREE_CENTRES_ROUND = 2;
    private static final int ON_A_CENTRE_ROUND = 3;
    private static final int ONE_EACH_ROUND = 0;
    private static final int REMAINDER_ROUND = 1;
    private static final int THREE_GROUPS_ROUND = 2;
    private static final int SPREAD = 5;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(ASSIGN)) {
            return assignCase(rng, round);
        }
        return updateCase(rng, round);
    }

    private static Case assignCase(CaseRng rng, int round) {
        switch (round) {
            case NEAR_ZERO_ROUND: {
                int[] centres = {rng.nextInt(0, 21), rng.nextInt(80, MOST_POSITION + 1)};
                int[] points = new int[rng.nextInt(FEWEST_POINTS, MOST_POINTS + 1)];
                for (int i = 0; i < points.length; i++) {
                    points[i] = rng.nextInt(0, 36);
                }
                return assignCase(points, centres);
            }
            case HALFWAY_ROUND: {
                int low = rng.nextInt(0, 40);
                int gap = 2 * rng.nextInt(1, 31);
                int[] centres = rng.nextBoolean() ? new int[] {low, low + gap} : new int[] {low + gap, low};
                int[] points = randomPoints(rng, rng.nextInt(FEWEST_POINTS, 9));
                points[rng.nextInt(points.length)] = low + gap / 2;
                return assignCase(points, centres);
            }
            case THREE_CENTRES_ROUND: {
                int[] anchors = {rng.nextInt(0, 20), rng.nextInt(40, 61), rng.nextInt(80, MOST_POSITION + 1)};
                int[] centres = rng.shuffle(anchors);
                int[] points = new int[rng.nextInt(3, MOST_POINTS + 1)];
                for (int i = 0; i < points.length; i++) {
                    int near = anchors[i % anchors.length] + rng.nextInt(2 * SPREAD + 1) - SPREAD;
                    points[i] = Math.max(0, Math.min(MOST_POSITION, near));
                }
                return assignCase(points, centres);
            }
            case ON_A_CENTRE_ROUND: {
                int[] centres = distinctCentres(rng, rng.nextInt(2, 4));
                int[] points = randomPoints(rng, rng.nextInt(FEWEST_POINTS, MOST_POINTS + 1));
                points[rng.nextInt(points.length)] = centres[rng.nextInt(centres.length)];
                return assignCase(points, centres);
            }
            default: {
                int[] centres = distinctCentres(rng, rng.nextInt(2, 4));
                return assignCase(randomPoints(rng, rng.nextInt(FEWEST_POINTS, MOST_POINTS + 1)), centres);
            }
        }
    }

    private static Case assignCase(int[] points, int[] centres) {
        return new Case("the points " + Values.list(points) + " and the centres " + Values.list(centres), Plot.of(1, 1),
                Call.method(ASSIGN, Call.of(points), Call.of(centres)));
    }

    private static Case updateCase(CaseRng rng, int round) {
        int k;
        int n;
        int[] points;
        int[] groups;
        switch (round) {
            case ONE_EACH_ROUND:
                k = rng.nextInt(2, 4);
                points = randomPoints(rng, k);
                groups = new int[k];
                for (int i = 0; i < k; i++) {
                    groups[i] = i;
                }
                break;
            case REMAINDER_ROUND:
                k = 2;
                n = rng.nextInt(3, 9);
                points = randomPoints(rng, n);
                points[0] = rng.nextInt(0, MOST_POSITION);
                points[1] = points[0] + 1;
                groups = new int[n];
                for (int i = 2; i < n; i++) {
                    groups[i] = 1;
                }
                break;
            case THREE_GROUPS_ROUND:
                k = 3;
                n = rng.nextInt(3, MOST_POINTS);
                points = randomPoints(rng, n);
                groups = randomGroups(rng, n, k);
                break;
            default:
                k = rng.nextInt(2, 4);
                n = rng.nextInt(k, MOST_POINTS + 1);
                points = randomPoints(rng, n);
                groups = randomGroups(rng, n, k);
                break;
        }
        return new Case("the points " + Values.list(points) + ", the groups " + Values.list(groups) + " and k " + k, Plot.of(1, 1),
                Call.method(UPDATE, Call.of(points), Call.of(groups), Call.of(k)));
    }

    /** Random groups 0 to k - 1, after the first k points are given the groups 0 to k - 1 (n is at least k). */
    private static int[] randomGroups(CaseRng rng, int n, int k) {
        int[] groups = new int[n];
        for (int i = 0; i < n; i++) {
            groups[i] = i < k ? i : rng.nextInt(k);
        }
        return groups;
    }

    private static int[] randomPoints(CaseRng rng, int n) {
        int[] points = new int[n];
        for (int i = 0; i < n; i++) {
            points[i] = rng.nextInt(MOST_POSITION + 1);
        }
        return points;
    }

    /** m different centres from 0 to 100. */
    private static int[] distinctCentres(CaseRng rng, int m) {
        int[] centres = new int[m];
        for (int i = 0; i < m; i++) {
            int value;
            boolean taken;
            do {
                value = rng.nextInt(MOST_POSITION + 1);
                taken = false;
                for (int j = 0; j < i; j++) {
                    if (centres[j] == value) {
                        taken = true;
                    }
                }
            } while (taken);
            centres[i] = value;
        }
        return centres;
    }

    /** The index of the centre nearest the point; the lower index on a tie. */
    private static int nearest(int point, int[] centres) {
        int best = 0;
        for (int c = 1; c < centres.length; c++) {
            if (Math.abs(point - centres[c]) < Math.abs(point - centres[best])) {
                best = c;
            }
        }
        return best;
    }

    /** The mean of the points in group g, whole-number division; 0 for an empty group (the cases never have one). */
    private static int meanOf(int[] points, int[] groups, int g) {
        int sum = 0;
        int count = 0;
        for (int i = 0; i < points.length; i++) {
            if (groups[i] == g) {
                sum += points[i];
                count++;
            }
        }
        return count == 0 ? 0 : sum / count;
    }

    /** Four plots on the road, two near centre 0 and two near centre 10 (no ties). */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] points = {1, 9, 3, 8};
        int[] centres = {0, 10};
        return new Case("the points " + Values.list(points) + " and the centres " + Values.list(centres), Plot.of(1, 1),
                Call.method(ASSIGN, Call.of(points), Call.of(centres)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("assign-right", "Wrong groups", ClusterThePlotsChecks::assignRight),
                new Check("update-right", "Wrong centres", ClusterThePlotsChecks::updateRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** assign returns, for each point, the index of its nearest centre. */
    private static void assignRight(CaseState state, CheckResult result) {
        if (!judges(state, ASSIGN, result)) {
            return;
        }
        int[] points = state.call().args().get(0).intArray();
        int[] centres = state.call().args().get(1).intArray();
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your assign method returned null; it must return an array with one group number for each of the " + points.length
                    + " points");
            return;
        }
        if (got.length != points.length) {
            result.fail("your assign method returned " + got.length + " entries; it must return one group number for each of the "
                    + points.length + " points");
            return;
        }
        for (int i = 0; i < points.length; i++) {
            int want = nearest(points[i], centres);
            if (got[i] != want) {
                int[] away = new int[centres.length];
                for (int c = 0; c < centres.length; c++) {
                    away[c] = Math.abs(points[i] - centres[c]);
                }
                result.fail("your assign method put the point " + points[i] + " at index " + i + " in group " + got[i] + "; the right group is "
                        + want + ": its distances to the centres " + Values.list(centres) + " are " + Values.list(away)
                        + ", and the nearest is centre " + want + " (the lower index on a tie)");
                return;
            }
        }
        result.pass();
    }

    /** update returns the mean of each group's points, whole-number division. */
    private static void updateRight(CaseState state, CheckResult result) {
        if (!judges(state, UPDATE, result)) {
            return;
        }
        int[] points = state.call().args().get(0).intArray();
        int[] groups = state.call().args().get(1).intArray();
        int k = state.call().args().get(2).intValue();
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your update method returned null; it must return an array with one centre for each of the " + k + " groups");
            return;
        }
        if (got.length != k) {
            result.fail("your update method returned " + got.length + " entries; it must return one centre for each of the " + k + " groups");
            return;
        }
        for (int g = 0; g < k; g++) {
            int want = meanOf(points, groups, g);
            if (got[g] != want) {
                int sum = 0;
                int count = 0;
                StringBuilder members = new StringBuilder();
                for (int i = 0; i < points.length; i++) {
                    if (groups[i] == g) {
                        if (count > 0) {
                            members.append(", ");
                        }
                        members.append(points[i]);
                        sum += points[i];
                        count++;
                    }
                }
                result.fail("your update method returned " + got[g] + " for group " + g + "; the right centre is " + want + ": the points in group "
                        + g + " are " + members + ", their sum is " + sum + ", there are " + count + " of them, and " + sum + " / " + count
                        + " is " + want + " with whole-number division");
                return;
            }
        }
        result.pass();
    }
}
