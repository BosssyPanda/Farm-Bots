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
 * layer-wrap (Hedge Maze, IB A2.1.5 the TCP/IP model, HL only): the player writes
 * {@code int segments(int bytes, int size)} (the transport layer cuts a message into segments of at most size
 * bytes), {@code int wireBytes(int payload, int[] headers)} (the 4 layers each add a header on the way down) and
 * {@code int nextExpected(int[] arrived)} (the lowest segment number that has not arrived). The harness calls each
 * method itself (wrapper none): case i calls METHODS.get(i % 3) and each check judges only its own method's cases.
 * Rounds (case index / 3): segments starts with an exact multiple, one byte over and one byte under; nextExpected
 * starts with nothing missing, then number 0 missing, then a gap in the middle, always shuffled. Later rounds are
 * random.
 */
public final class LayerWrapChecks implements ObjectiveChecks {
    private static final String SEGMENTS = "segments";
    private static final String WIRE = "wireBytes";
    private static final String NEXT = "nextExpected";
    private static final List<String> METHODS = List.of(SEGMENTS, WIRE, NEXT);

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(SEGMENTS)) {
            int size = rng.nextInt(5, 21);
            int pieces = rng.nextInt(1, 8);
            int bytes = round == 0 ? size * pieces : round == 1 ? size * pieces + 1 : round == 2 ? size * pieces + size - 1 : rng.nextInt(1, 150);
            return new Case(bytes + " bytes and the size " + size, Plot.of(1, 1), Call.method(SEGMENTS, Call.of(bytes), Call.of(size)));
        }
        if (method.equals(WIRE)) {
            int[] headers = new int[4];
            for (int i = 0; i < headers.length; i++) {
                headers[i] = rng.nextInt(1, 41);
            }
            int payload = rng.nextInt(20, 501);
            return new Case(payload + " bytes and the headers " + Values.list(headers), Plot.of(1, 1), Call.method(WIRE, Call.of(payload), Call.of(headers)));
        }
        int count = rng.nextInt(3, 9);
        int missing = round == 0 ? -1 : round == 1 ? 0 : round == 2 ? rng.nextInt(1, count - 1) : rng.nextInt(-1, count);
        int[] all = new int[missing < 0 ? count : count - 1];
        int at = 0;
        for (int number = 0; number < count; number++) {
            if (number != missing) {
                all[at++] = number;
            }
        }
        int[] arrived = rng.shuffle(all);
        return new Case("the arrived numbers " + Values.list(arrived), Plot.of(1, 1), Call.method(NEXT, Call.of(arrived)));
    }

    private static int segmentsOf(int bytes, int size) {
        int count = bytes / size;
        if (bytes % size > 0) {
            count++;
        }
        return count;
    }

    private static int wireOf(int payload, int[] headers) {
        int total = payload;
        for (int header : headers) {
            total += header;
        }
        return total;
    }

    private static int nextOf(int[] arrived) {
        int next = 0;
        boolean again = true;
        while (again) {
            again = false;
            for (int number : arrived) {
                if (number == next) {
                    next++;
                    again = true;
                }
            }
        }
        return next;
    }

    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(SEGMENTS)) {
            return segmentsOf(kase.call().args().get(0).intValue(), kase.call().args().get(1).intValue());
        }
        if (method.equals(WIRE)) {
            return wireOf(kase.call().args().get(0).intValue(), kase.call().args().get(1).intArray());
        }
        return nextOf(kase.call().args().get(0).intArray());
    }

    /** Shows 250 bytes in segments of 100, the example in the starter comment: 3 segments. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int bytes = 250;
        int size = 100;
        return new Case(bytes + " bytes and the size " + size, Plot.of(1, 1), Call.method("segments", Call.of(bytes), Call.of(size)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("segments-right", "Wrong segment count", (state, result) -> judge(state, result, SEGMENTS)),
                new Check("wire-right", "Wrong wire size", (state, result) -> judge(state, result, WIRE)),
                new Check("next-right", "Wrong next number", (state, result) -> judge(state, result, NEXT)));
    }

    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int want;
        String shown;
        String why;
        if (method.equals(SEGMENTS)) {
            int bytes = state.call().args().get(0).intValue();
            int size = state.call().args().get(1).intValue();
            want = segmentsOf(bytes, size);
            shown = bytes + " bytes and the size " + size;
            why = bytes % size == 0 ? "the message fills " + want + " segments exactly"
                    : "the last segment holds the " + bytes % size + " bytes that are left over, and it still counts";
        } else if (method.equals(WIRE)) {
            int payload = state.call().args().get(0).intValue();
            int[] headers = state.call().args().get(1).intArray();
            want = wireOf(payload, headers);
            shown = payload + " bytes and the headers " + Values.list(headers);
            why = "each of the 4 layers adds its header to the " + payload + " bytes of the message";
        } else {
            int[] arrived = state.call().args().get(0).intArray();
            want = nextOf(arrived);
            shown = "the arrived numbers " + Values.list(arrived);
            why = "the receiver asks for the lowest number that has not arrived, and it must be the first gap, counting from 0";
        }
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + state.returnedInt() + "; the right answer is " + want + ": " + why);
    }
}
