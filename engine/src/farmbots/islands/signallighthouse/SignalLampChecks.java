package farmbots.islands.signallighthouse;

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
 * signal-lamp (Signal Lighthouse, IB A1.2.3 logic gates): the player's Strategy declares
 * {@code boolean nand(boolean, boolean)}, {@code nor}, {@code xor}, {@code xnor} (same shape) and
 * {@code boolean lampOn(boolean dark, boolean ship, boolean fog)}, and the harness calls them itself
 * (wrapper none, 40 cases). Case i calls METHODS.get(i % 5) in the order nand, nor, xor, xnor, lampOn;
 * round = i / 5 (8 rounds each). Each check judges only its own method's cases.
 *
 * <p>Rounds for the four gates: rounds 0 to 3 are the four input rows in counting order (false false,
 * false true, true false, true true), rounds 4 to 7 are random rows. Rounds for lampOn: rounds 0 to 7 are
 * the eight rows in counting order (dark, ship, fog as bits, dark the left-most), so every row is judged on
 * every seed. The starter returns false from nand, so it fails nand-right at round 0, where the answer is true.
 */
public final class SignalLampChecks implements ObjectiveChecks {
    private static final String NAND = "nand";
    private static final String NOR = "nor";
    private static final String XOR = "xor";
    private static final String XNOR = "xnor";
    private static final String LAMP_ON = "lampOn";
    /** Case i calls METHODS.get(i % 5). */
    private static final List<String> METHODS = List.of(NAND, NOR, XOR, XNOR, LAMP_ON);
    private static final int ROWS_IN_ORDER = 4;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(LAMP_ON)) {
            boolean dark = round / 4 % 2 == 1;
            boolean ship = round / 2 % 2 == 1;
            boolean fog = round % 2 == 1;
            return new Case("dark = " + dark + ", ship = " + ship + " and fog = " + fog, Plot.of(1, 1),
                    Call.method(LAMP_ON, Call.of(dark), Call.of(ship), Call.of(fog)));
        }
        boolean a;
        boolean b;
        if (round < ROWS_IN_ORDER) {
            a = round / 2 % 2 == 1;
            b = round % 2 == 1;
        } else {
            a = rng.nextBoolean();
            b = rng.nextBoolean();
        }
        return new Case("a = " + a + " and b = " + b, Plot.of(1, 1), Call.method(method, Call.of(a), Call.of(b)));
    }

    /** The reference for the four gates. */
    private static boolean gate(String name, boolean a, boolean b) {
        if (name.equals(NAND)) {
            return !(a && b);
        }
        if (name.equals(NOR)) {
            return !(a || b);
        }
        if (name.equals(XOR)) {
            return a != b;
        }
        return a == b;
    }

    /** run.call.expected: the gate's output for its two inputs, or (dark AND ship) OR fog for lampOn, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        boolean a = kase.call().args().get(0).booleanValue();
        boolean b = kase.call().args().get(1).booleanValue();
        if (method.equals(LAMP_ON)) {
            return (a && b) || kase.call().args().get(2).booleanValue();
        }
        if (method.equals(NAND) || method.equals(NOR) || method.equals(XOR) || method.equals(XNOR)) {
            return gate(method, a, b);
        }
        return null;
    }

    /** The shown test is the NAND row of the task text: a = true and b = false, where the right answer is true. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return new Case("a = true and b = false", Plot.of(1, 1), Call.method(NAND, Call.of(true), Call.of(false)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("nand-right", "Wrong NAND output", SignalLampChecks::nandRight),
                new Check("nor-right", "Wrong NOR output", SignalLampChecks::norRight),
                new Check("xor-right", "Wrong XOR output", SignalLampChecks::xorRight),
                new Check("xnor-right", "Wrong XNOR output", SignalLampChecks::xnorRight),
                new Check("lamp-right", "Wrong lamp", SignalLampChecks::lampRight));
    }

    private static void nandRight(CaseState state, CheckResult result) {
        judgeGate(state, result, NAND, "NAND is false only when both inputs are true");
    }

    private static void norRight(CaseState state, CheckResult result) {
        judgeGate(state, result, NOR, "NOR is true only when both inputs are false");
    }

    private static void xorRight(CaseState state, CheckResult result) {
        judgeGate(state, result, XOR, "XOR is true when exactly one input is true");
    }

    private static void xnorRight(CaseState state, CheckResult result) {
        judgeGate(state, result, XNOR, "XNOR is true when both inputs are the same");
    }

    /** One gate's judge: a case that called another method passes here without being judged. */
    private static void judgeGate(CaseState state, CheckResult result, String method, String rule) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        boolean a = state.call().args().get(0).booleanValue();
        boolean b = state.call().args().get(1).booleanValue();
        boolean want = gate(method, a, b);
        boolean got = state.returnedBoolean();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + rule);
    }

    /** lampOn is (dark AND ship) OR fog. */
    private static void lampRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(LAMP_ON)) {
            result.pass();
            return;
        }
        boolean dark = state.call().args().get(0).booleanValue();
        boolean ship = state.call().args().get(1).booleanValue();
        boolean fog = state.call().args().get(2).booleanValue();
        boolean want = (dark && ship) || fog;
        boolean got = state.returnedBoolean();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your lampOn method returned " + got + "; the right answer is " + want
                + ": the lamp is on when it is dark and a ship is near, or when there is fog");
    }
}
