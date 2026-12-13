public class Strategy {
    // Return the sum of the squared differences: add up (actual[i] - predicted[i]) squared for every plot.
    // error({10, 20}, {12, 17}) is 4 + 9 = 13. This starter always returns 0.
    public long error(int[] actual, int[] predicted) {
        return 0;
    }

    // Each row of predictions is one model's guesses. Return the index of the model with the smallest error.
    // A tie goes to the lowest index. This starter always returns 0.
    public int pick(int[] actual, int[][] predictions) {
        return 0;
    }
}
