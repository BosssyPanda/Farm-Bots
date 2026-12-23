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
 * pattern-bench (Clockwork Workshop, IB B3.2.5 design patterns): the player writes Registry (a singleton),
 * GadgetFactory (a factory) and Bell (an observer subject); Listener, Counter, Gadget, Whistle and Lamp are given.
 * The given driver Strategy uses them and the harness calls its three methods (wrapper none):
 * {@code int registry(int[] amounts)} asks for the Registry twice, sends the amounts at even positions to the
 * first name and the others to the second, and returns the first name's count (the sum of all amounts when both
 * names hold the one Registry); {@code int priceList(int[] kinds)} adds up the prices of the gadgets one factory
 * makes (kind 1 a Whistle, 3; kind 2 a Lamp, 8; any other kind a Gadget, 1); {@code int[] bell(int listeners,
 * int[] rings)} adds counter i to the bell just before ring i when i is less than listeners, rings every ring,
 * and returns each counter's total (counter j hears the rings from position j on; a counter never added stays 0).
 * Case i calls registry, priceList, bell for i % 3 = 0, 1, 2; 8 cases each. This class recomputes each answer from
 * the call's arguments.
 *
 * <p>Rounds (case index / 3), the same on every seed. registry: round 0 two amounts, round 1 one amount, round 2
 * eight amounts. priceList: round 0 {1}, round 1 {2}, round 2 {0, 3}, round 3 no kinds. bell: round 0 one listener
 * and three rings, round 1 three listeners and three rings, round 2 five listeners and two rings, round 3 no
 * listeners. The other rounds are random. The starter's getInstance makes a new Registry each time, so it fails
 * registry-right in round 0.
 */
public final class PatternBenchChecks implements ObjectiveChecks {
    private static final String REGISTRY = "registry";
    private static final String PRICE_LIST = "priceList";
    private static final String BELL = "bell";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(REGISTRY, PRICE_LIST, BELL);
    private static final int MOST_ENTRIES = 8;
    private static final int MOST_AMOUNT = 20;
    private static final int KIND_COUNT = 4;
    private static final int WHISTLE = 1;
    private static final int LAMP = 2;
    private static final int WHISTLE_PRICE = 3;
    private static final int LAMP_PRICE = 8;
    private static final int GADGET_PRICE = 1;
    private static final int MOST_LISTENERS = 5;
    private static final int MOST_RING = 9;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(REGISTRY)) {
            return registryCase(rng, round);
        }
        if (method.equals(PRICE_LIST)) {
            return priceListCase(rng, round);
        }
        return bellCase(rng, round);
    }

    private static Case registryCase(CaseRng rng, int round) {
        int length;
        switch (round) {
            case 0:
                length = 2;
                break;
            case 1:
                length = 1;
                break;
            case 2:
                length = MOST_ENTRIES;
                break;
            default:
                length = rng.nextInt(MOST_ENTRIES + 1);
                break;
        }
        int[] amounts = new int[length];
        for (int i = 0; i < length; i++) {
            amounts[i] = rng.nextInt(1, MOST_AMOUNT + 1);
        }
        return new Case("the amounts " + Values.list(amounts), Plot.of(1, 1), Call.method(REGISTRY, Call.of(amounts)));
    }

    private static Case priceListCase(CaseRng rng, int round) {
        int[] kinds;
        switch (round) {
            case 0:
                kinds = new int[] {WHISTLE};
                break;
            case 1:
                kinds = new int[] {LAMP};
                break;
            case 2:
                kinds = new int[] {0, 3};
                break;
            case 3:
                kinds = new int[0];
                break;
            default:
                kinds = new int[rng.nextInt(MOST_ENTRIES + 1)];
                for (int i = 0; i < kinds.length; i++) {
                    kinds[i] = rng.nextInt(KIND_COUNT);
                }
                break;
        }
        return new Case("the kinds " + Values.list(kinds), Plot.of(1, 1), Call.method(PRICE_LIST, Call.of(kinds)));
    }

    private static Case bellCase(CaseRng rng, int round) {
        int listeners;
        int ringCount;
        switch (round) {
            case 0:
                listeners = 1;
                ringCount = 3;
                break;
            case 1:
                listeners = 3;
                ringCount = 3;
                break;
            case 2:
                listeners = MOST_LISTENERS;
                ringCount = 2;
                break;
            case 3:
                listeners = 0;
                ringCount = rng.nextInt(1, 5);
                break;
            default:
                listeners = rng.nextInt(MOST_LISTENERS + 1);
                ringCount = rng.nextInt(MOST_ENTRIES + 1);
                break;
        }
        int[] rings = new int[ringCount];
        for (int i = 0; i < ringCount; i++) {
            rings[i] = rng.nextInt(1, MOST_RING + 1);
        }
        return new Case(Values.count(listeners, "listener", "listeners") + " and the rings " + Values.list(rings), Plot.of(1, 1),
                Call.method(BELL, Call.of(listeners), Call.of(rings)));
    }

    /** The price of one gadget of this kind. */
    private static int price(int kind) {
        if (kind == WHISTLE) {
            return WHISTLE_PRICE;
        }
        if (kind == LAMP) {
            return LAMP_PRICE;
        }
        return GADGET_PRICE;
    }

    /** The shown test: the starter's own example, three amounts sent to two names of the Registry, which must add up to 14. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] amounts = {5, 7, 2};
        return new Case("the amounts " + Values.list(amounts), Plot.of(1, 1), Call.method(REGISTRY, Call.of(amounts)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("registry-right", "Wrong registry count", PatternBenchChecks::registryRight),
                new Check("prices-right", "Wrong price list", PatternBenchChecks::pricesRight),
                new Check("bell-right", "Wrong bell report", PatternBenchChecks::bellRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** registry returns the sum of all the amounts (one Registry behind both names); other cases pass here. */
    private static void registryRight(CaseState state, CheckResult result) {
        if (!judges(state, REGISTRY, result)) {
            return;
        }
        int[] amounts = state.call().args().get(0).intArray();
        int want = 0;
        for (int i = 0; i < amounts.length; i++) {
            want = want + amounts[i];
        }
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your registry method returned " + got + "; the right answer is " + want
                + ": both calls to getInstance() must give the one same Registry, so its count holds all of " + Values.list(amounts));
    }

    /** priceList returns the sum of the prices of the gadgets the factory makes; other cases pass here. */
    private static void pricesRight(CaseState state, CheckResult result) {
        if (!judges(state, PRICE_LIST, result)) {
            return;
        }
        int[] kinds = state.call().args().get(0).intArray();
        int[] prices = new int[kinds.length];
        int want = 0;
        for (int i = 0; i < kinds.length; i++) {
            prices[i] = price(kinds[i]);
            want = want + prices[i];
        }
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your priceList method returned " + got + "; the right answer is " + want + ": the prices are " + Values.list(prices)
                + ", because kind 1 is a Whistle (3), kind 2 is a Lamp (8) and any other kind is a plain Gadget (1)");
    }

    /** bell returns each counter's total: counter j hears the rings from position j on; other cases pass here. */
    private static void bellRight(CaseState state, CheckResult result) {
        if (!judges(state, BELL, result)) {
            return;
        }
        int listeners = state.call().args().get(0).intValue();
        int[] rings = state.call().args().get(1).intArray();
        int[] want = new int[listeners];
        for (int j = 0; j < listeners; j++) {
            for (int i = j; i < rings.length; i++) {
                want[j] = want[j] + rings[i];
            }
        }
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your bell method returned null; the right answer is " + Values.list(want) + ": return one total for each counter");
            return;
        }
        if (got.length != want.length) {
            result.fail("your bell method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                    + ": return one total for each of the " + listeners + " counters");
            return;
        }
        for (int j = 0; j < want.length; j++) {
            if (got[j] != want[j]) {
                result.fail("your bell method returned " + Values.list(got) + "; the right answer is " + Values.list(want) + ": counter " + j
                        + " is added just before ring " + j + ", so it should hear every ring from position " + j
                        + " on, in the order they happen");
                return;
            }
        }
        result.pass();
    }
}
