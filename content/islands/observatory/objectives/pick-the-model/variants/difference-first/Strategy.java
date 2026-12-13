public class Strategy {
    // Return the sum of the squared differences: add up (actual[i] - predicted[i]) squared for every plot.
    // error({10, 20}, {12, 17}) is 4 + 9 = 13.
    public long error(int[] actual, int[] predicted) {
        long total = 0;
        for (int i = 0; i < actual.length; i++) {
            int difference = actual[i] - predicted[i];
            total = total + difference * difference;
        }
        return total;
    }

    // Each row of predictions is one model's guesses. Return the index of the model with the smallest error.
    // A tie goes to the lowest index.
    public int pick(int[] actual, int[][] predictions) {
        int best = 0;
        long bestError = error(actual, predictions[0]);
        int m = 1;
        while (m < predictions.length) {
            long current = error(actual, predictions[m]);
            if (current < bestError) {
                bestError = current;
                best = m;
            }
            m = m + 1;
        }
        return best;
    }
}
