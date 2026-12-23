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
import java.util.Arrays;
import java.util.List;

/**
 * dock-queue (Harbor Warehouse, IB B2.2.4 queues): the player builds a queue by hand on an array. events is a
 * list of 0 to 12 numbers: 1 to 99 is a boat with that id joining the back of the queue, 0 serves the boat at
 * the front (a 0 on an empty queue does nothing). The player's Strategy declares {@code int[] served(int[]
 * events)}, the ids in the order they were served, and {@code int nextUp(int[] events)}, the id at the front after
 * all events or -1 when the queue is empty. The harness calls both itself (wrapper none): case i calls served
 * when i is even and nextUp when it is odd, 12 cases each, and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 2), the same shape for both methods on every seed: round 0 no events; round 1 three to
 * five arrivals and no 0; round 2 three to five arrivals followed by as many 0s; round 3 a 0 on the empty queue,
 * then a, b, 0; round 4 a, b, 0, c, 0, 0; round 5 twelve random events; the other rounds are random with length
 * 0 to 12 and a 0 with chance 2 in 5. The pinned ids are all different.
 */
public final class DockQueueChecks implements ObjectiveChecks {
    private static final String SERVED = "served";
    private static final String NEXT_UP = "nextUp";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(SERVED, NEXT_UP);
    private static final int EMPTY = -1;
    private static final int MOST_EVENTS = 12;
    private static final int MOST_ID = 99;
    private static final int MOST_ARRIVALS = 5;
    /** Pinned ids come from separate bands of this width, so they are different: 5 bands reach 90. */
    private static final int ID_BAND = 18;
    private static final int ZERO_CHANCE = 2;
    private static final int ZERO_OUT_OF = 5;
    private static final int NO_EVENTS_ROUND = 0;
    private static final int ONLY_ARRIVALS_ROUND = 1;
    private static final int ARRIVE_THEN_SERVE_ROUND = 2;
    private static final int SERVE_ON_EMPTY_ROUND = 3;
    private static final int MIXED_ROUND = 4;
    private static final int FULL_ROUND = 5;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int[] events = events(rng, index / METHODS.size());
        return new Case("the events " + Values.list(events), Plot.of(1, 1), Call.method(method, Call.of(events)));
    }

    private static int[] events(CaseRng rng, int round) {
        switch (round) {
            case NO_EVENTS_ROUND:
                return new int[0];
            case ONLY_ARRIVALS_ROUND:
                return distinctIds(rng, rng.nextInt(3, MOST_ARRIVALS + 1));
            case ARRIVE_THEN_SERVE_ROUND: {
                int[] ids = distinctIds(rng, rng.nextInt(3, MOST_ARRIVALS + 1));
                int[] events = new int[ids.length * 2];
                for (int i = 0; i < ids.length; i++) {
                    events[i] = ids[i];
                }
                return events;
            }
            case SERVE_ON_EMPTY_ROUND: {
                int[] ids = distinctIds(rng, 2);
                return new int[] {0, ids[0], ids[1], 0};
            }
            case MIXED_ROUND: {
                int[] ids = distinctIds(rng, 3);
                return new int[] {ids[0], ids[1], 0, ids[2], 0, 0};
            }
            case FULL_ROUND:
                return randomEvents(rng, MOST_EVENTS);
            default:
                return randomEvents(rng, rng.nextInt(MOST_EVENTS + 1));
        }
    }

    /** count different ids, in a shuffled order; count is at most MOST_ARRIVALS. */
    private static int[] distinctIds(CaseRng rng, int count) {
        int[] ids = new int[count];
        for (int i = 0; i < count; i++) {
            ids[i] = rng.nextInt(1, ID_BAND + 1) + ID_BAND * i;
        }
        return rng.shuffle(ids);
    }

    private static int[] randomEvents(CaseRng rng, int length) {
        int[] events = new int[length];
        for (int i = 0; i < length; i++) {
            if (rng.nextInt(ZERO_OUT_OF) < ZERO_CHANCE) {
                events[i] = 0;
            } else {
                events[i] = rng.nextInt(1, MOST_ID + 1);
            }
        }
        return events;
    }

    /** The ids in the order they were served. */
    private static int[] expectedServed(int[] events) {
        int[] queue = new int[events.length];
        int head = 0;
        int tail = 0;
        int[] done = new int[events.length];
        int count = 0;
        for (int event : events) {
            if (event == 0) {
                if (head != tail) {
                    done[count] = queue[head];
                    count++;
                    head++;
                }
            } else {
                queue[tail] = event;
                tail++;
            }
        }
        return Arrays.copyOf(done, count);
    }

    /** The id at the front after all events, or EMPTY. */
    private static int expectedNextUp(int[] events) {
        int[] queue = new int[events.length];
        int head = 0;
        int tail = 0;
        for (int event : events) {
            if (event == 0) {
                if (head != tail) {
                    head++;
                }
            } else {
                queue[tail] = event;
                tail++;
            }
        }
        if (head == tail) {
            return EMPTY;
        }
        return queue[head];
    }

    /** The shown test is the example of the task text: boats join and are served, so the player sees the oldest boat go first. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] events = {5, 8, 0, 3, 0, 0};
        return new Case("the events " + Values.list(events), Plot.of(1, 1), Call.method(SERVED, Call.of(events)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("served-right", "Wrong serving order", DockQueueChecks::servedRight),
                new Check("next-right", "Wrong next boat", DockQueueChecks::nextRight));
    }

    /** served returns the ids in the order they were served; a nextUp case passes here. */
    private static void servedRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(SERVED)) {
            result.pass();
            return;
        }
        int[] events = state.call().args().get(0).intArray();
        int[] want = expectedServed(events);
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your served method returned null; the right answer is " + Values.list(want)
                    + ": return an array, even when it is empty");
            return;
        }
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your served method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                + ": each 0 serves the boat at the front, so the boat that has waited longest goes first");
    }

    /** nextUp returns the id at the front, or -1 when the queue is empty; a served case passes here. */
    private static void nextRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(NEXT_UP)) {
            result.pass();
            return;
        }
        int[] events = state.call().args().get(0).intArray();
        int want = expectedNextUp(events);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your nextUp method returned " + got + "; the right answer is " + want + ": "
                + (want == EMPTY ? "every boat that arrived has been served, so the queue is empty and the answer is -1"
                        : "the front boat is the one that has waited longest and has not been served"));
    }
}
