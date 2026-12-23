package farmbots.islands.hedgemaze;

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
 * packet-post (Hedge Maze, IB A2.3.3 packet switching): the harness calls three methods itself (wrapper none).
 * {@code int packetOf(int item, int packetSize)}: segmenting, item / packetSize. {@code int[] reassemble(int[]
 * sequence, int[] payload)}: the packets arrived out of order and sequence[i] is the place of packet i, so place s of
 * the message holds the payload of the packet numbered s (the sequence is a permutation). {@code int
 * firstMissing(int[] sequence, int total)}: the lowest number below total that did not arrive, or -1. Case i calls
 * METHODS.get(i % 3) and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 3), the same shape on every seed: round 0 gives item 0, packets that arrived in order and
 * every packet arrived; round 1 gives the last item of a packet, packets that arrived in reverse order and only packet
 * 0 missing; round 2 gives the first item of a packet, a shuffled arrival and only the last packet missing. The other
 * rounds are random.
 */
public final class PacketPostChecks implements ObjectiveChecks {
    private static final String PACKET = "packetOf";
    private static final String MESSAGE = "reassemble";
    private static final String MISSING = "firstMissing";
    private static final List<String> METHODS = List.of(PACKET, MESSAGE, MISSING);
    private static final int FIRST_ROUND = 0;
    private static final int SECOND_ROUND = 1;
    private static final int THIRD_ROUND = 2;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(PACKET)) {
            int packetSize = rng.nextInt(2, 9);
            int packet = rng.nextInt(0, 8);
            int item;
            if (round == FIRST_ROUND) {
                item = 0;
            } else if (round == SECOND_ROUND) {
                item = packet * packetSize + packetSize - 1;
            } else if (round == THIRD_ROUND) {
                item = (packet + 1) * packetSize;
            } else {
                item = rng.nextInt(0, 64);
            }
            return new Case("item " + item + " with packets of " + packetSize, Plot.of(1, 1), Call.method(PACKET, Call.of(item), Call.of(packetSize)));
        }
        if (method.equals(MESSAGE)) {
            int size = rng.nextInt(3, 9);
            int[] sequence = order(rng, size, round);
            int[] payload = new int[size];
            for (int i = 0; i < size; i++) {
                payload[i] = rng.nextInt(10, 100);
            }
            return new Case("the sequence " + Values.list(sequence) + " and payload " + Values.list(payload), Plot.of(1, 1), Call.method(MESSAGE, Call.of(sequence), Call.of(payload)));
        }
        int total = rng.nextInt(4, 10);
        int[] arrived = order(rng, total, round);
        int[] kept;
        if (round == FIRST_ROUND) {
            kept = arrived;
        } else if (round == SECOND_ROUND) {
            kept = without(arrived, 0);
        } else if (round == THIRD_ROUND) {
            kept = without(arrived, total - 1);
        } else {
            int[] mask = new int[total];
            int count = 0;
            for (int i = 0; i < total; i++) {
                if (rng.nextInt(4) != 0) {
                    mask[count] = arrived[i];
                    count++;
                }
            }
            kept = Arrays.copyOf(mask, count);
        }
        return new Case("the sequence " + Values.list(kept) + " and total " + total, Plot.of(1, 1), Call.method(MISSING, Call.of(kept), Call.of(total)));
    }

    /** A permutation of 0 to size - 1: in order, reversed or shuffled. */
    private static int[] order(CaseRng rng, int size, int round) {
        int[] values = new int[size];
        for (int i = 0; i < size; i++) {
            values[i] = round == SECOND_ROUND ? size - 1 - i : i;
        }
        if (round == FIRST_ROUND || round == SECOND_ROUND) {
            return values;
        }
        return rng.shuffle(values);
    }

    private static int[] without(int[] values, int removed) {
        int[] kept = new int[values.length - 1];
        int count = 0;
        for (int value : values) {
            if (value != removed) {
                kept[count] = value;
                count++;
            }
        }
        return kept;
    }

    private static int[] rebuild(int[] sequence, int[] payload) {
        int[] message = new int[sequence.length];
        for (int i = 0; i < sequence.length; i++) {
            message[sequence[i]] = payload[i];
        }
        return message;
    }

    private static int missing(int[] sequence, int total) {
        for (int want = 0; want < total; want++) {
            boolean arrived = false;
            for (int value : sequence) {
                if (value == want) {
                    arrived = true;
                }
            }
            if (!arrived) {
                return want;
            }
        }
        return -1;
    }

    @Override
    public Object expected(Case kase) {
        List<Call.Arg> args = kase.call().args();
        String method = kase.call().name();
        if (method.equals(PACKET)) {
            return args.get(0).intValue() / args.get(1).intValue();
        }
        if (method.equals(MESSAGE)) {
            return rebuild(args.get(0).intArray(), args.get(1).intArray());
        }
        return missing(args.get(0).intArray(), args.get(1).intValue());
    }

    /** Shows item 9 with packets of 4, the example in the starter comment: it is in packet 2. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int item = 9;
        int packetSize = 4;
        return new Case("item " + item + " with packets of " + packetSize, Plot.of(1, 1), Call.method("packetOf", Call.of(item), Call.of(packetSize)));
    }

    @Override
    public List<Check> checks() {
        return List.of(
                new Check("packet-right", "Wrong packet number", (state, result) -> judgeNumber(state, result, PACKET)),
                new Check("message-right", "Wrong message", PacketPostChecks::judgeMessage),
                new Check("missing-right", "Wrong missing packet", (state, result) -> judgeNumber(state, result, MISSING)));
    }

    private static void judgeNumber(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        List<Call.Arg> args = state.call().args();
        int want = method.equals(PACKET) ? args.get(0).intValue() / args.get(1).intValue() : missing(args.get(0).intArray(), args.get(1).intValue());
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String working = method.equals(PACKET)
                ? "the packet is the item divided by the packet size, with the fraction dropped"
                : want == -1 ? "every number from 0 up to total - 1 arrived, so the answer is -1" : "the lowest number that is not in the list is " + want + ", and numbers start at 0";
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }

    private static void judgeMessage(CaseState state, CheckResult result) {
        if (!state.call().name().equals(MESSAGE)) {
            result.pass();
            return;
        }
        int[] want = rebuild(state.call().args().get(0).intArray(), state.call().args().get(1).intArray());
        int[] got = state.returnedIntArray();
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your reassemble method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                + ": the data of the packet with sequence number s belongs at place s, not at the place where it arrived");
    }
}
