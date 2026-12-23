package farmbots.islands.harborwarehouse;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import farmbots.harness.Values;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * crate-carousel (Harbor Warehouse, IB B4.1.3 singly, doubly and circular lists): the player writes the class
 * Ring (insertAfter, remove, step over a DNode current; DNode and the driver Strategy are given and read-only).
 * The harness calls the driver's one method {@code int[] turnRing(int[] ops, int[] args)} (one HARNESS requiresMethod
 * rule; wrapper none). The driver holds current, starting null, and counts size itself: op 1 insertAfter(current,
 * arg), op 2 remove(current), op 3 step(current, arg). It returns 2 * size values: the values met going forward
 * from current, then the values met going backward. This class models the ring with an ArrayList and an index
 * for current, and builds the same array. Every case calls turnRing; the one check compares the whole array.
 *
 * <p>Rounds (case index), the same on every seed, with a, b, c different random values. Round 0 inserts a (the
 * ring of one: both links point to itself); round 1 inserts a, b, c; round 2 then steps 1; round 3 steps -1;
 * round 4 then removes the current crate; round 5 inserts a then removes it (an empty array); round 6 removes
 * on an empty ring, then inserts a; round 7 steps 5 on a ring of 3, which wraps past the start. The other rounds
 * are 12 random operations, insert about half the time; a step is 1 to 5 forward or backward, never 0.
 */
public final class CrateCarouselChecks implements ObjectiveChecks {
    private static final String RUN = "turnRing";
    private static final int INSERT = 1;
    private static final int REMOVE = 2;
    private static final int STEP = 3;
    private static final int MOST_OPS = 12;
    private static final int MOST_STEP = 5;
    private static final int MOST_VALUE = 99;
    /** A message longer than this shows only the first direction that differs. */
    private static final int LONGEST_DETAIL = 280;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int[][] data = operations(rng, index);
        return new Case("the operations " + Values.list(data[0]) + " (1 insert, 2 remove, 3 step) with the numbers "
                + Values.list(data[1]), Plot.of(1, 1), Call.method(RUN, Call.of(data[0]), Call.of(data[1])));
    }

    /** The operations and their numbers of case round. */
    private static int[][] operations(CaseRng rng, int round) {
        int a = rng.nextInt(1, 34);
        int b = rng.nextInt(34, 67);
        int c = rng.nextInt(67, MOST_VALUE + 1);
        switch (round) {
            case 0:
                return new int[][] {{INSERT}, {a}};
            case 1:
                return new int[][] {{INSERT, INSERT, INSERT}, {a, b, c}};
            case 2:
                return new int[][] {{INSERT, INSERT, INSERT, STEP}, {a, b, c, 1}};
            case 3:
                return new int[][] {{INSERT, INSERT, INSERT, STEP}, {a, b, c, -1}};
            case 4:
                return new int[][] {{INSERT, INSERT, INSERT, REMOVE}, {a, b, c, 0}};
            case 5:
                return new int[][] {{INSERT, REMOVE}, {a, 0}};
            case 6:
                return new int[][] {{REMOVE, INSERT}, {0, a}};
            case 7:
                return new int[][] {{INSERT, INSERT, INSERT, STEP}, {a, b, c, MOST_STEP}};
            default: {
                int[] ops = new int[MOST_OPS];
                int[] args = new int[MOST_OPS];
                for (int i = 0; i < MOST_OPS; i++) {
                    ops[i] = rng.nextBoolean() ? INSERT : rng.nextInt(REMOVE, STEP + 1);
                    if (ops[i] == INSERT) {
                        args[i] = rng.nextInt(1, MOST_VALUE + 1);
                    } else if (ops[i] == STEP) {
                        int distance = rng.nextInt(1, MOST_STEP + 1);
                        args[i] = rng.nextBoolean() ? distance : -distance;
                    }
                }
                return new int[][] {ops, args};
            }
        }
    }

    /** The right result: the values going forward from current, then the values going backward. */
    private static int[] expected(int[] ops, int[] args) {
        List<Integer> ring = new ArrayList<>();
        int at = 0;
        for (int i = 0; i < ops.length; i++) {
            switch (ops[i]) {
                case INSERT:
                    if (ring.isEmpty()) {
                        ring.add(args[i]);
                        at = 0;
                    } else {
                        ring.add(at + 1, args[i]);
                        at = at + 1;
                    }
                    break;
                case REMOVE:
                    if (!ring.isEmpty()) {
                        ring.remove(at);
                        at = ring.isEmpty() ? 0 : at % ring.size();
                    }
                    break;
                default:
                    if (!ring.isEmpty()) {
                        at = Math.floorMod(at + args[i], ring.size());
                    }
                    break;
            }
        }
        int n = ring.size();
        int[] out = new int[2 * n];
        for (int k = 0; k < n; k++) {
            out[k] = ring.get((at + k) % n);
            out[n + k] = ring.get(Math.floorMod(at - k, n));
        }
        return out;
    }

    /** The shown test is the example of the task text: three crates inserted, the ring read forward and then backward. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] ops = {INSERT, INSERT, INSERT};
        int[] args = {4, 6, 9};
        return new Case("the operations " + Values.list(ops) + " (1 insert, 2 remove, 3 step) with the numbers "
                + Values.list(args), Plot.of(1, 1), Call.method(RUN, Call.of(ops), Call.of(args)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("ring-right", "Wrong ring", CrateCarouselChecks::ringRight));
    }

    /** turnRing returns the ring read forward and then backward from the current crate. */
    private static void ringRight(CaseState state, CheckResult result) {
        if (!state.returned()) {
            result.fail("your Ring code stopped with an error before the ring could be read");
            return;
        }
        int[] want = expected(state.call().args().get(0).intArray(), state.call().args().get(1).intArray());
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your turnRing method returned null; it should return the ring read forward and then backward");
            return;
        }
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        if (got.length != want.length) {
            result.fail("your ring read " + Values.count(got.length / 2, "crate", "crates") + " going each way; the right ring has "
                    + Values.count(want.length / 2, "crate", "crates") + ": check that every insert and remove fixes all the links");
            return;
        }
        int n = want.length / 2;
        int[] wantForward = Arrays.copyOfRange(want, 0, n);
        int[] wantBackward = Arrays.copyOfRange(want, n, 2 * n);
        int[] gotForward = Arrays.copyOfRange(got, 0, n);
        int[] gotBackward = Arrays.copyOfRange(got, n, 2 * n);
        String both = "going forward from the current crate the ring should read " + Values.list(wantForward)
                + " and going backward " + Values.list(wantBackward) + "; yours reads " + Values.list(gotForward)
                + " and " + Values.list(gotBackward);
        if (both.length() <= LONGEST_DETAIL) {
            result.fail(both);
        } else if (!Arrays.equals(wantForward, gotForward)) {
            result.fail("going forward from the current crate the ring should read " + Values.list(wantForward)
                    + "; yours reads " + Values.list(gotForward));
        } else {
            result.fail("going backward from the current crate the ring should read " + Values.list(wantBackward)
                    + "; yours reads " + Values.list(gotBackward));
        }
    }
}
