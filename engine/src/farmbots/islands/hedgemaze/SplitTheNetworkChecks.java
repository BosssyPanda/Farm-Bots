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
import java.util.List;

/**
 * split-the-network (Hedge Maze, IB A2.2.4 network segmentation): the harness calls three methods itself (wrapper
 * none). {@code int subnetOf(int address, int blockSize)} is subnetting: address / blockSize. {@code int
 * broadcastReach(int[] segment, int sender)} counts the other devices in the sender's segment, the work of a VLAN
 * label. {@code int segmentSize(int[] segment, int wanted)} counts the devices with that label. Case i calls
 * METHODS.get(i % 3) and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 3), the same shape on every seed: round 0 gives an address that opens a block (a multiple of
 * the block size), a network of 1 segment and a segment that nobody is in; round 1 gives the last address of a block, a
 * sender alone in its segment and a segment that holds every device; round 2 gives an address in block 0, a sender in
 * a segment of 2 and a segment of 1 device. The other rounds are random.
 */
public final class SplitTheNetworkChecks implements ObjectiveChecks {
    private static final String SUBNET = "subnetOf";
    private static final String REACH = "broadcastReach";
    private static final String SIZE = "segmentSize";
    private static final List<String> METHODS = List.of(SUBNET, REACH, SIZE);
    private static final int OPENING_ROUND = 0;
    private static final int CLOSING_ROUND = 1;
    private static final int SMALL_ROUND = 2;
    private static final int SEGMENTS = 4;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(SUBNET)) {
            int blockSize = rng.nextInt(2, 9);
            int block = rng.nextInt(1, 8);
            int address;
            if (round == OPENING_ROUND) {
                address = block * blockSize;
            } else if (round == CLOSING_ROUND) {
                address = block * blockSize + blockSize - 1;
            } else if (round == SMALL_ROUND) {
                address = rng.nextInt(blockSize);
            } else {
                address = rng.nextInt(0, 64);
            }
            return new Case("address " + address + " with blocks of " + blockSize, Plot.of(1, 1), Call.method(SUBNET, Call.of(address), Call.of(blockSize)));
        }
        int size = rng.nextInt(5, 11);
        int[] segment = new int[size];
        for (int d = 0; d < size; d++) {
            segment[d] = rng.nextInt(SEGMENTS);
        }
        int sender = rng.nextInt(size);
        int wanted = rng.nextInt(SEGMENTS);
        if (round == OPENING_ROUND) {
            if (method.equals(REACH)) {
                java.util.Arrays.fill(segment, 1);
            } else {
                java.util.Arrays.fill(segment, 0);
                wanted = 3;
            }
        } else if (round == CLOSING_ROUND) {
            if (method.equals(REACH)) {
                java.util.Arrays.fill(segment, 0);
                segment[sender] = 2;
            } else {
                java.util.Arrays.fill(segment, 2);
                wanted = 2;
            }
        } else if (round == SMALL_ROUND) {
            java.util.Arrays.fill(segment, 0);
            if (method.equals(REACH)) {
                segment[sender] = 1;
                segment[(sender + 1) % size] = 1;
            } else {
                wanted = 1;
                segment[rng.nextInt(size)] = 1;
            }
        }
        String label = "the list segment " + Values.list(segment) + (method.equals(REACH) ? " and sender " + sender : " and wanted segment " + wanted);
        return new Case(label, Plot.of(1, 1), Call.method(method, Call.of(segment), Call.of(method.equals(REACH) ? sender : wanted)));
    }

    private static int count(int[] segment, int wanted) {
        int total = 0;
        for (int value : segment) {
            if (value == wanted) {
                total++;
            }
        }
        return total;
    }

    private static int answer(String method, List<Call.Arg> args) {
        if (method.equals(SUBNET)) {
            return args.get(0).intValue() / args.get(1).intValue();
        }
        int[] segment = args.get(0).intArray();
        if (method.equals(REACH)) {
            return count(segment, segment[args.get(1).intValue()]) - 1;
        }
        return count(segment, args.get(1).intValue());
    }

    @Override
    public Object expected(Case kase) {
        return answer(kase.call().name(), kase.call().args());
    }

    @Override
    public List<Check> checks() {
        return List.of(
                new Check("subnet-right", "Wrong subnet", (state, result) -> judge(state, result, SUBNET)),
                new Check("reach-right", "Wrong broadcast reach", (state, result) -> judge(state, result, REACH)),
                new Check("size-right", "Wrong segment size", (state, result) -> judge(state, result, SIZE)));
    }

    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int want = answer(method, state.call().args());
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String working;
        if (method.equals(SUBNET)) {
            working = "the block number is the address divided by the block size, with the fraction dropped";
        } else if (method.equals(REACH)) {
            working = "count the devices in the sender's own segment, and leave the sender out because it does not receive its own broadcast";
        } else {
            working = "count the devices whose segment is the wanted one: " + want + " of them";
        }
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }
}
