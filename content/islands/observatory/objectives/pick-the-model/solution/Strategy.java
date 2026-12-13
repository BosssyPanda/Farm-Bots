public class Strategy {
    // Return the sum of the squared differences: add up (actual[i] - predicted[i]) squared for every plot.
    // error({10, 20}, {12, 17}) is 4 + 9 = 13.
    public long error(int[] actual, int[] predicted) {
        long total = 0;
        for (int i = 0; i < actual.length; i++) {
            total = total + (actual[i] - predicted[i]) * (actual[i] - predicted[i]);
        }
        return total;
    }

    // Each row of predictions is one model's guesses. Return the index of the model with the smallest error.
    // A tie goes to the lowest index.
    public int pick(int[] actual, int[][] predictions) {
        int best = 0;
        for (int m = 1; m < predictions.length; m++) {
            if (error(actual, predictions[m]) < error(actual, predictions[best])) {
                best = m;
            }
        }
        return best;
    }
}
