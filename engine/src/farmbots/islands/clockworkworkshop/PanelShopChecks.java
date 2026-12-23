package farmbots.islands.clockworkworkshop;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import java.util.List;

/**
 * panel-shop (Clockwork Workshop, IB B3.2.3 abstraction and abstract classes): the player writes the abstract
 * class Panel (abstract area(), shared paintCost() = area * 3 + 5 and bigger(other) = a strictly larger area) and
 * its subclasses RectPanel(width, height) and SquarePanel(side). The given driver Strategy builds panels and the
 * harness calls its two methods (wrapper none): {@code int cost(int kind, int first, int second)} (kind 0 a
 * rectangle of first by second, any other kind a square with side first; second is then unused) returns the
 * panel's paintCost, and {@code boolean firstBigger(int width, int height, int side)} asks whether the rectangle
 * is bigger than the square. Case i calls cost when i is even and firstBigger when it is odd, 12 cases each. All
 * lengths are 1 to 20. This class recomputes each answer from the call's arguments.
 *
 * <p>Rounds (case index / 2), the same on every seed. cost: round 0 a 1 by 1 rectangle (8), round 1 a square with
 * side 2 to 20, round 2 a rectangle whose sides differ; the others are random (kind random). firstBigger: round 0
 * equal areas (false), round 1 the rectangle larger, round 2 the square larger; the others are random. The
 * starter's paintCost returns 0, so it fails cost-right in round 0.
 */
public final class PanelShopChecks implements ObjectiveChecks {
    private static final String COST = "cost";
    private static final String FIRST_BIGGER = "firstBigger";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(COST, FIRST_BIGGER);
    private static final int MOST_LENGTH = 20;
    private static final int RECTANGLE = 0;
    private static final int SQUARE = 1;
    private static final int PER_UNIT = 3;
    private static final int SETUP_FEE = 5;
    /** Equal areas come from w = p * p, h = q * q and side = p * q, with p and q from 1 to MOST_FACTOR. */
    private static final int MOST_FACTOR = 4;
    /** A square this small is always smaller than a rectangle whose sides are above MOST_SMALL (and the other way round). */
    private static final int MOST_SMALL = 10;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(COST)) {
            return costCase(rng, round);
        }
        return biggerCase(rng, round);
    }

    private static Case costCase(CaseRng rng, int round) {
        int kind;
        int first;
        int second = rng.nextInt(1, MOST_LENGTH + 1);
        switch (round) {
            case 0:
                kind = RECTANGLE;
                first = 1;
                second = 1;
                break;
            case 1:
                kind = SQUARE;
                first = rng.nextInt(2, MOST_LENGTH + 1);
                break;
            case 2:
                kind = RECTANGLE;
                first = rng.nextInt(1, MOST_LENGTH + 1);
                second = rng.nextInt(1, MOST_LENGTH);
                if (second >= first) {
                    second = second + 1;
                }
                break;
            default:
                kind = rng.nextInt(2);
                first = rng.nextInt(1, MOST_LENGTH + 1);
                break;
        }
        String label = kind == RECTANGLE ? "a rectangle " + first + " by " + second : "a square with side " + first;
        return new Case(label, Plot.of(1, 1), Call.method(COST, Call.of(kind), Call.of(first), Call.of(second)));
    }

    private static Case biggerCase(CaseRng rng, int round) {
        int width;
        int height;
        int side;
        switch (round) {
            case 0: {
                int p = rng.nextInt(1, MOST_FACTOR + 1);
                int q = rng.nextInt(1, MOST_FACTOR + 1);
                width = p * p;
                height = q * q;
                side = p * q;
                break;
            }
            case 1:
                side = rng.nextInt(1, MOST_SMALL + 1);
                width = rng.nextInt(MOST_SMALL + 1, MOST_LENGTH + 1);
                height = rng.nextInt(MOST_SMALL + 1, MOST_LENGTH + 1);
                break;
            case 2:
                side = rng.nextInt(MOST_SMALL + 1, MOST_LENGTH + 1);
                width = rng.nextInt(1, MOST_SMALL + 1);
                height = rng.nextInt(1, MOST_SMALL + 1);
                break;
            default:
                width = rng.nextInt(1, MOST_LENGTH + 1);
                height = rng.nextInt(1, MOST_LENGTH + 1);
                side = rng.nextInt(1, MOST_LENGTH + 1);
                break;
        }
        return new Case("a " + width + " by " + height + " rectangle and a square with side " + side, Plot.of(1, 1),
                Call.method(FIRST_BIGGER, Call.of(width), Call.of(height), Call.of(side)));
    }

    /** run.call.expected: cost is the panel's area * 3 + 5; firstBigger is whether the rectangle's area beats the square's, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int a = kase.call().args().get(0).intValue();
        int b = kase.call().args().get(1).intValue();
        int c = kase.call().args().get(2).intValue();
        if (kase.call().name().equals(COST)) {
            int area = a == RECTANGLE ? b * c : b * b;
            return area * PER_UNIT + SETUP_FEE;
        }
        if (kase.call().name().equals(FIRST_BIGGER)) {
            return a * b > c * c;
        }
        return null;
    }

    /** The shown test: the paint cost of a 4 by 3 rectangle, area 12 * 3 + 5 = 41. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int kind = RECTANGLE;
        int first = 4;
        int second = 3;
        return new Case("a rectangle " + first + " by " + second, Plot.of(1, 1),
                Call.method(COST, Call.of(kind), Call.of(first), Call.of(second)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("cost-right", "Wrong paint cost", PanelShopChecks::costRight),
                new Check("bigger-right", "Wrong comparison", PanelShopChecks::biggerRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** cost returns area * 3 + 5; a firstBigger case passes here. */
    private static void costRight(CaseState state, CheckResult result) {
        if (!judges(state, COST, result)) {
            return;
        }
        int kind = state.call().args().get(0).intValue();
        int first = state.call().args().get(1).intValue();
        int second = state.call().args().get(2).intValue();
        int area;
        String areaText;
        if (kind == RECTANGLE) {
            area = first * second;
            areaText = "the area is " + first + " * " + second + " = " + area;
        } else {
            area = first * first;
            areaText = "the area is " + first + " * " + first + " = " + area;
        }
        int want = area * PER_UNIT + SETUP_FEE;
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your cost method returned " + got + "; the right answer is " + want + ": " + areaText + ", and the paint cost is "
                + area + " * " + PER_UNIT + " + " + SETUP_FEE + " = " + want);
    }

    /** firstBigger is true when the rectangle's area is larger than the square's. */
    private static void biggerRight(CaseState state, CheckResult result) {
        if (!judges(state, FIRST_BIGGER, result)) {
            return;
        }
        int width = state.call().args().get(0).intValue();
        int height = state.call().args().get(1).intValue();
        int side = state.call().args().get(2).intValue();
        int rectArea = width * height;
        int squareArea = side * side;
        boolean want = rectArea > squareArea;
        boolean got = state.returnedBoolean();
        if (got == want) {
            result.pass();
            return;
        }
        String why = rectArea == squareArea ? "the areas are both " + rectArea + ", and bigger needs a larger area, not an equal one"
                : "the rectangle's area is " + rectArea + " and the square's is " + squareArea;
        result.fail("your firstBigger method returned " + got + "; the right answer is " + want + ": " + why);
    }
}
