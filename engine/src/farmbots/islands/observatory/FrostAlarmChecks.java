package farmbots.islands.observatory;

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
 * frost-alarm (Observatory, IB A4.3.8 artificial neural networks): the player's Strategy declares
 * {@code int fire(int[] inputs, int[] weights, int bias)} (the weighted total plus the bias; 1 when it is above 0,
 * else 0) and {@code int[] learn(int[] inputs, int[] weights, int bias, int wanted)} (one perceptron training step:
 * error = wanted - fire; new weight = weight + error * input; new bias = bias + error; the result is the new
 * weights followed by the new bias). The harness calls each method itself (wrapper none). Case i calls fire when i
 * is even and learn when it is odd; round = i / 2 (12 rounds each). Each check judges only its own method's cases.
 * Neurons have 2 to 4 inputs; inputs 0 to 5, weights -5 to 5, bias -10 to 10, wanted 0 or 1.
 *
 * <p>Pinned rounds, the same shape on every seed. fire: 0 a total of exactly 0 (the answer is 0); 1 a total of
 * exactly 1 (the answer is 1); 2 a negative total; 3 all inputs 0 with a positive bias (the answer is 1). learn:
 * 0 the neuron is already right (nothing changes); 1 wanted 1 but the neuron gives 0; 2 wanted 0 but the neuron
 * gives 1. The other rounds are random. The pinned totals come from small neurons built by withTotal.
 */
public final class FrostAlarmChecks implements ObjectiveChecks {
    private static final String FIRE = "fire";
    private static final String LEARN = "learn";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(FIRE, LEARN);
    private static final int FEWEST_INPUTS = 2;
    private static final int MOST_INPUTS = 4;
    private static final int MOST_INPUT = 5;
    private static final int MOST_WEIGHT = 5;
    private static final int MOST_BIAS = 10;

    /** One neuron: its inputs, weights and bias. */
    private record Neuron(int[] inputs, int[] weights, int bias) {
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(FIRE)) {
            return fireCase(rng, round);
        }
        return learnCase(rng, round);
    }

    private static Neuron randomNeuron(CaseRng rng) {
        int length = rng.nextInt(FEWEST_INPUTS, MOST_INPUTS + 1);
        int[] inputs = new int[length];
        int[] weights = new int[length];
        for (int i = 0; i < length; i++) {
            inputs[i] = rng.nextInt(MOST_INPUT + 1);
            weights[i] = rng.nextInt(-MOST_WEIGHT, MOST_WEIGHT + 1);
        }
        return new Neuron(inputs, weights, rng.nextInt(-MOST_BIAS, MOST_BIAS + 1));
    }

    /**
     * A small neuron (2 or 3 inputs) whose weighted total plus bias is exactly total. The last input is 1, the
     * others are 0 to 2 with weights -1 to 1, so the weighted sum is between -6 and 6 and the bias stays within
     * -10 to 10 for any total from -3 to 3.
     */
    private static Neuron withTotal(CaseRng rng, int total) {
        int length = rng.nextInt(2, 4);
        int[] inputs = new int[length];
        int[] weights = new int[length];
        int sum = 0;
        for (int i = 0; i < length - 1; i++) {
            inputs[i] = rng.nextInt(3);
            weights[i] = rng.nextInt(-1, 2);
            sum += inputs[i] * weights[i];
        }
        inputs[length - 1] = 1;
        weights[length - 1] = rng.nextInt(-2, 3);
        sum += weights[length - 1];
        return new Neuron(inputs, weights, total - sum);
    }

    /** Every input 0, weights random, a positive bias: the total is the bias. */
    private static Neuron silentWithPositiveBias(CaseRng rng) {
        int length = rng.nextInt(FEWEST_INPUTS, MOST_INPUTS + 1);
        int[] weights = new int[length];
        for (int i = 0; i < length; i++) {
            weights[i] = rng.nextInt(-MOST_WEIGHT, MOST_WEIGHT + 1);
        }
        return new Neuron(new int[length], weights, rng.nextInt(1, MOST_BIAS + 1));
    }

    private static String describe(Neuron neuron) {
        return "the inputs " + Values.list(neuron.inputs()) + ", weights " + Values.list(neuron.weights()) + " and bias "
                + neuron.bias();
    }

    private static Case fireCase(CaseRng rng, int round) {
        Neuron neuron;
        switch (round) {
            case 0:
                neuron = withTotal(rng, 0);
                break;
            case 1:
                neuron = withTotal(rng, 1);
                break;
            case 2:
                neuron = withTotal(rng, -rng.nextInt(1, 4));
                break;
            case 3:
                neuron = silentWithPositiveBias(rng);
                break;
            default:
                neuron = randomNeuron(rng);
                break;
        }
        return new Case(describe(neuron), Plot.of(1, 1),
                Call.method(FIRE, Call.of(neuron.inputs()), Call.of(neuron.weights()), Call.of(neuron.bias())));
    }

    private static Case learnCase(CaseRng rng, int round) {
        Neuron neuron;
        int wanted;
        switch (round) {
            case 0:
                neuron = randomNeuron(rng);
                wanted = fireReference(neuron.inputs(), neuron.weights(), neuron.bias());
                break;
            case 1:
                neuron = withTotal(rng, -rng.nextInt(4));
                wanted = 1;
                break;
            case 2:
                neuron = withTotal(rng, rng.nextInt(1, 4));
                wanted = 0;
                break;
            default:
                neuron = randomNeuron(rng);
                wanted = rng.nextInt(2);
                break;
        }
        return new Case(describe(neuron) + " and wanted " + wanted, Plot.of(1, 1),
                Call.method(LEARN, Call.of(neuron.inputs()), Call.of(neuron.weights()), Call.of(neuron.bias()),
                        Call.of(wanted)));
    }

    private static int totalReference(int[] inputs, int[] weights, int bias) {
        int total = bias;
        for (int i = 0; i < inputs.length && i < weights.length; i++) {
            total += inputs[i] * weights[i];
        }
        return total;
    }

    private static int fireReference(int[] inputs, int[] weights, int bias) {
        return totalReference(inputs, weights, bias) > 0 ? 1 : 0;
    }

    /** The new weights followed by the new bias. */
    private static int[] learnReference(int[] inputs, int[] weights, int bias, int wanted) {
        int error = wanted - fireReference(inputs, weights, bias);
        int[] result = new int[weights.length + 1];
        for (int i = 0; i < weights.length; i++) {
            result[i] = weights[i] + error * inputs[i];
        }
        result[weights.length] = bias + error;
        return result;
    }

    /** A neuron that must fire: 3 * 2 + 2 * -1 + -1 = 3, above 0 (the start code never fires). */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        Neuron neuron = new Neuron(new int[] {3, 2}, new int[] {2, -1}, -1);
        return new Case(describe(neuron), Plot.of(1, 1),
                Call.method(FIRE, Call.of(neuron.inputs()), Call.of(neuron.weights()), Call.of(neuron.bias())));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("fire-right", "Wrong output", FrostAlarmChecks::fireRight),
                new Check("learn-right", "Wrong new weights", FrostAlarmChecks::learnRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** fire returns 1 when the weighted total plus the bias is above 0, and 0 otherwise. */
    private static void fireRight(CaseState state, CheckResult result) {
        if (!judges(state, FIRE, result)) {
            return;
        }
        int[] inputs = state.call().args().get(0).intArray();
        int[] weights = state.call().args().get(1).intArray();
        int bias = state.call().args().get(2).intValue();
        int total = totalReference(inputs, weights, bias);
        int want = total > 0 ? 1 : 0;
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        StringBuilder sum = new StringBuilder();
        for (int i = 0; i < inputs.length && i < weights.length; i++) {
            sum.append(weights[i]).append(" * ").append(inputs[i]).append(" + ");
        }
        sum.append(bias);
        result.fail("your fire method returned " + got + "; the right answer is " + want + ": " + sum + " = " + total
                + ", which is " + (total > 0 ? "above 0" : "not above 0"));
    }

    /** learn returns the weights nudged by error * input, followed by the bias nudged by error. */
    private static void learnRight(CaseState state, CheckResult result) {
        if (!judges(state, LEARN, result)) {
            return;
        }
        int[] inputs = state.call().args().get(0).intArray();
        int[] weights = state.call().args().get(1).intArray();
        int bias = state.call().args().get(2).intValue();
        int wanted = state.call().args().get(3).intValue();
        int output = fireReference(inputs, weights, bias);
        int[] want = learnReference(inputs, weights, bias, wanted);
        int[] got = state.returnedIntArray();
        String rule = "the neuron gives " + output + " and " + wanted + " is wanted, so error is " + (wanted - output)
                + "; new weight = weight + error * input, new bias = bias + error";
        if (got == null) {
            result.fail("your learn method returned null; return " + want.length + " numbers: the new weights, then the new bias: "
                    + rule);
            return;
        }
        if (got.length != want.length) {
            result.fail("your learn method returned " + Values.list(got) + " with " + got.length + " numbers; the right answer is "
                    + Values.list(want) + " with " + want.length + ", the new weights followed by the new bias: " + rule);
            return;
        }
        for (int i = 0; i < want.length; i++) {
            if (got[i] != want[i]) {
                result.fail("your learn method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                        + ": " + (i < weights.length ? "weight " + i : "the bias") + " should be " + want[i] + ", because " + rule);
                return;
            }
        }
        result.pass();
    }
}
