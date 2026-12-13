public class Strategy {
    // Multiply each input by its weight, add them all up, add the bias. Return 1 when the total is above 0, else 0.
    // fire({1, 2}, {3, -1}, -1) is 0, because 3 - 2 - 1 = 0 is not above 0. This starter always returns 0.
    public int fire(int[] inputs, int[] weights, int bias) {
        return 0;
    }

    // One training step. error = wanted - fire(inputs, weights, bias). Each new weight is weight + error * input,
    // the new bias is bias + error. Return the new weights followed by the new bias (one longer than weights).
    // learn({1, 2}, {3, -1}, -1, 1) is {4, 1, 0}. This starter returns an empty array.
    public int[] learn(int[] inputs, int[] weights, int bias, int wanted) {
        return new int[0];
    }
}
