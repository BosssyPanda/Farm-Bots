public class Strategy {
    // Return the weighted total: each input times its weight, all added up, plus the bias.
    private int total(int[] inputs, int[] weights, int bias) {
        int sum = bias;
        for (int i = 0; i < inputs.length; i++) {
            sum = sum + inputs[i] * weights[i];
        }
        return sum;
    }

    // Multiply each input by its weight, add them all up, add the bias. Return 1 when the total is above 0, else 0.
    // fire({1, 2}, {3, -1}, -1) is 0, because 3 - 2 - 1 = 0 is not above 0.
    public int fire(int[] inputs, int[] weights, int bias) {
        if (total(inputs, weights, bias) > 0) {
            return 1;
        }
        return 0;
    }

    // One training step. error = wanted - fire(inputs, weights, bias). Each new weight is weight + error * input,
    // the new bias is bias + error. Return the new weights followed by the new bias (one longer than weights).
    // learn({1, 2}, {3, -1}, -1, 1) is {4, 1, 0}.
    public int[] learn(int[] inputs, int[] weights, int bias, int wanted) {
        int error = wanted - fire(inputs, weights, bias);
        int[] result = new int[weights.length + 1];
        int i = 0;
        while (i < weights.length) {
            result[i] = weights[i] + error * inputs[i];
            i = i + 1;
        }
        result[i] = bias + error;
        return result;
    }
}
