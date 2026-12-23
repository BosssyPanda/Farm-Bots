package farmbots.islands.homefarm;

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
 * hay-pyramid (Home Farm, IB B1.1.3 computational thinking): a pyramid of hay has 1 bale in the top layer, 2 in
 * the next, and so on, so n layers need n(n+1)/2 bales. The player writes {@code int balesNeeded(int layers)}
 * (layers 0 to 200) and {@code int fullLayers(int bales)}, the most complete layers that many bales build
 * (bales 0 to 20000). The harness calls each method itself (two HARNESS requiresMethod rules; wrapper none):
 * case i calls balesNeeded when i is even and fullLayers when it is odd, 12 cases each, round i / 2, and each
 * check judges only its own method's cases.
 *
 * <p>Rounds, the same shape on every seed. balesNeeded: 0 is 0 layers, 1 is 1 layer, 2 is 200 layers, the
 * rest random from 0 to 200. fullLayers: 0 is 0 bales; 1 is exactly a pyramid number T(k) for a random k from 1
 * to 199 (answer k); 2 is one bale short, T(k) - 1 for k from 2 to 199 (answer k - 1); 3 is one bale over,
 * T(k) + 1 for k from 2 to 198 (answer k); 4 is 20000 bales (answer 199); the rest random from 0 to 20000.
 * The starter returns 0 from both, so it fails balesNeeded at round 1 (case 2).
 */
public final class HayPyramidChecks implements ObjectiveChecks {
    private static final String BALES = "balesNeeded";
    private static final String LAYERS = "fullLayers";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(BALES, LAYERS);
    private static final int MOST_LAYERS = 200;
    private static final int MOST_BALES = 20000;
    private static final int NO_LAYERS_ROUND = 0;
    private static final int ONE_LAYER_ROUND = 1;
    private static final int MOST_LAYERS_ROUND = 2;
    private static final int NO_BALES_ROUND = 0;
    private static final int EXACT_ROUND = 1;
    private static final int ONE_SHORT_ROUND = 2;
    private static final int ONE_OVER_ROUND = 3;
    private static final int MOST_BALES_ROUND = 4;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(BALES)) {
            int layers = layersFor(rng, round);
            return new Case("a pyramid of " + Values.count(layers, "layer", "layers"), Plot.of(1, 1),
                    Call.method(BALES, Call.of(layers)));
        }
        int bales = balesFor(rng, round);
        return new Case(Values.count(bales, "bale", "bales"), Plot.of(1, 1), Call.method(LAYERS, Call.of(bales)));
    }

    private static int layersFor(CaseRng rng, int round) {
        switch (round) {
            case NO_LAYERS_ROUND:
                return 0;
            case ONE_LAYER_ROUND:
                return 1;
            case MOST_LAYERS_ROUND:
                return MOST_LAYERS;
            default:
                return rng.nextInt(MOST_LAYERS + 1);
        }
    }

    private static int balesFor(CaseRng rng, int round) {
        switch (round) {
            case NO_BALES_ROUND:
                return 0;
            case EXACT_ROUND:
                return triangle(rng.nextInt(1, MOST_LAYERS));
            case ONE_SHORT_ROUND:
                return triangle(rng.nextInt(2, MOST_LAYERS)) - 1;
            case ONE_OVER_ROUND:
                return triangle(rng.nextInt(2, MOST_LAYERS - 1)) + 1;
            case MOST_BALES_ROUND:
                return MOST_BALES;
            default:
                return rng.nextInt(MOST_BALES + 1);
        }
    }

    /** The bales a pyramid of n layers needs: 1 + 2 + ... + n. */
    private static int triangle(int n) {
        return n * (n + 1) / 2;
    }

    /** The most layers whose bales fit in the given bales. */
    private static int layersIn(int bales) {
        int n = 0;
        while (triangle(n + 1) <= bales) {
            n = n + 1;
        }
        return n;
    }

    /** run.call.expected: balesNeeded is triangle(layers), fullLayers layersIn(bales), as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int n = kase.call().args().get(0).intValue();
        if (kase.call().name().equals(BALES)) {
            return triangle(n);
        }
        if (kase.call().name().equals(LAYERS)) {
            return layersIn(n);
        }
        return null;
    }

    /**
     * The call the board shows: balesNeeded(3), the task's own example (1 + 2 + 3 = 6 bales).
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int layers = 3;
        return new Case("a pyramid of " + Values.count(layers, "layer", "layers"), Plot.of(1, 1),
                Call.method(BALES, Call.of(layers)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("bales-right", "Wrong bale count", HayPyramidChecks::balesRight),
                new Check("layers-right", "Wrong layer count", HayPyramidChecks::layersRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** balesNeeded returns 1 + 2 + ... + layers. */
    private static void balesRight(CaseState state, CheckResult result) {
        if (!judges(state, BALES, result)) {
            return;
        }
        int layers = state.call().args().get(0).intValue();
        int want = triangle(layers);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String why;
        if (layers == 0) {
            why = "a pyramid with no layers needs no bales";
        } else if (layers == 1) {
            why = "one layer needs 1 bale";
        } else if (layers == 2) {
            why = "the layers add 1 + 2 bales, which makes " + want;
        } else {
            why = "the layers add 1 + 2 + ... + " + layers + " bales, which makes " + want;
        }
        result.fail("your balesNeeded method returned " + got + "; the right answer is " + want + ": " + why);
    }

    /** fullLayers returns the most complete layers the bales build. */
    private static void layersRight(CaseState state, CheckResult result) {
        if (!judges(state, LAYERS, result)) {
            return;
        }
        int bales = state.call().args().get(0).intValue();
        int want = layersIn(bales);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your fullLayers method returned " + got + "; the right answer is " + want + ": " + want + " layers need "
                + triangle(want) + " bales, and one more layer would need " + triangle(want + 1)
                + ", which is more than " + bales);
    }
}
