public class Strategy {
    public long error(int[] actual, int[] predicted) {
        long total = 0;
        for (int i = 0; i < actual.length; i++) {
            int miss = actual[i] - predicted[i];
            total = total + miss * miss;
        }
        return total;
    }

    public int pick(int[] actual, int[][] predictions) {
        // best starts as model 0, so the loop starts at model 1.
        int best = 0;
        for (int m = 1; m < predictions.length; m++) {
            if (error(actual, predictions[m]) < error(actual, predictions[best])) {
                best = m;
            }
        }
        return predictions[best][0];
    }
}
