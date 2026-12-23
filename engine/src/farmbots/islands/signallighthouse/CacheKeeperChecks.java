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
 * cache-keeper (Signal Lighthouse, IB A1.1.4 primary memory, cache hit and miss): a cache has {@code slots} slots and
 * starts empty. A request is a hit when its address (1 or more) is in a slot. A miss saves a copy in slot 0, then slot
 * 1 and so on, wrapping to slot 0, so a new copy replaces the oldest one (first in, first out). The player writes
 * {@code int countHits(int[] requests, int slots)}, {@code int countMisses(...)} and {@code int accessTicks(...)} (a
 * hit takes 1 tick, a miss 10). The harness calls each method itself (wrapper none): case i calls METHODS.get(i % 3),
 * and each check judges only its own method's cases. Every case has at least 1 request.
 *
 * <p>Rounds (case index / 3), the same shape on every seed. Round 0 asks for the same address again and again (every
 * request after the first is a hit). Round 1 uses only new addresses (no hits). Round 2 cycles through 1 address more
 * than the cache has slots (first in, first out never hits). Round 3 is the pattern A B A C A B on 2 slots, where a
 * cache that replaces the least recently used copy gets another count. The other rounds are random.
 */
public final class CacheKeeperChecks implements ObjectiveChecks {
    private static final String HITS = "countHits";
    private static final String MISSES = "countMisses";
    private static final String TICKS = "accessTicks";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(HITS, MISSES, TICKS);
    private static final int HIT_TICKS = 1;
    private static final int MISS_TICKS = 10;
    private static final int MOST_SLOTS = 4;
    private static final int MOST_ADDRESS = 6;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int slots = rng.nextInt(1, MOST_SLOTS + 1);
        int n = rng.nextInt(5, 13);
        int[] requests = new int[n];
        if (round == 0) {
            int address = rng.nextInt(1, MOST_ADDRESS + 1);
            for (int i = 0; i < n; i++) {
                requests[i] = address;
            }
        } else if (round == 1) {
            for (int i = 0; i < n; i++) {
                requests[i] = i + 1;
            }
        } else if (round == 2) {
            slots = rng.nextInt(1, MOST_SLOTS);
            for (int i = 0; i < n; i++) {
                requests[i] = i % (slots + 1) + 1;
            }
        } else if (round == 3) {
            slots = 2;
            int a = rng.nextInt(1, 3);
            int b = rng.nextInt(3, 5);
            int c = rng.nextInt(5, 7);
            requests = new int[] {a, b, a, c, a, b};
        } else {
            for (int i = 0; i < n; i++) {
                requests[i] = rng.nextInt(1, MOST_ADDRESS + 1);
            }
        }
        return new Case("the requests " + Values.list(requests) + " and " + Values.count(slots, "slot", "slots"), Plot.of(1, 1),
                Call.method(method, Call.of(requests), Call.of(slots)));
    }

    private static int hitsOf(int[] requests, int slots) {
        int[] cache = new int[slots];
        int next = 0;
        int hits = 0;
        for (int request : requests) {
            boolean found = false;
            for (int copy : cache) {
                if (copy == request) {
                    found = true;
                }
            }
            if (found) {
                hits++;
            } else {
                cache[next] = request;
                next = (next + 1) % slots;
            }
        }
        return hits;
    }

    /** run.call.expected: the hits, the misses or the ticks (an int). */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        int[] requests = kase.call().args().get(0).intArray();
        int slots = kase.call().args().get(1).intValue();
        return valueOf(method, requests, slots);
    }

    private static int valueOf(String method, int[] requests, int slots) {
        int hits = hitsOf(requests, slots);
        if (method.equals(HITS)) {
            return hits;
        }
        int misses = requests.length - hits;
        if (method.equals(MISSES)) {
            return misses;
        }
        return hits * HIT_TICKS + misses * MISS_TICKS;
    }

    /** The shown test is the example of the task text: 6 requests on 2 slots, where 2 are hits and 4 are misses. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] requests = {1, 2, 1, 2, 3, 1};
        int slots = 2;
        return new Case("the requests " + Values.list(requests) + " and " + Values.count(slots, "slot", "slots"), Plot.of(1, 1),
                Call.method(HITS, Call.of(requests), Call.of(slots)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("hits-right", "Wrong number of hits", (state, result) -> judge(state, result, HITS)),
                new Check("misses-right", "Wrong number of misses", (state, result) -> judge(state, result, MISSES)),
                new Check("ticks-right", "Wrong access ticks", (state, result) -> judge(state, result, TICKS)));
    }

    /** Judges the cases of one method; a case that called another method passes. */
    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int[] requests = state.call().args().get(0).intArray();
        int slots = state.call().args().get(1).intValue();
        int want = valueOf(method, requests, slots);
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        int hits = hitsOf(requests, slots);
        result.fail("your " + method + " method returned " + state.returnedInt() + "; the right answer is " + want + ": with " + Values.count(slots, "slot", "slots")
                + ", " + Values.count(requests.length, "request", "requests") + (requests.length == 1 ? " gives " : " give ") + Values.count(hits, "hit", "hits") + " and "
                + Values.count(requests.length - hits, "miss", "misses") + ", and a miss replaces the oldest copy");
    }
}
