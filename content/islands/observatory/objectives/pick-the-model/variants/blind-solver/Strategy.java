public class Strategy {
    public long error(int[] actual, int[] predicted) {
        long total = 0;
        for (int i = 0; i < actual.length; i++) {
            long diff = actual[i] - predicted[i];
            total = total + diff * diff;
        }
        return total;
    }

    public int pick(int[] actual, int[][] predictions) {
        int best = 0;
        long bestError = error(actual, predictions[0]);
        for (int m = 1; m < predictions.length; m++) {
            long e = error(actual, predictions[m]);
            if (e < bestError) {
                bestError = e;
                best = m;
            }
        }
        return best;
    }
}
