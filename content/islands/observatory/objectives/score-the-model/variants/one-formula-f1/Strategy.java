public class Strategy {
    public double accuracy(int[] actual, int[] predicted) {
        int matches = 0;
        for (int i = 0; i < actual.length; i++) {
            if (actual[i] == predicted[i]) {
                matches++;
            }
        }
        return (double) matches / actual.length;
    }

    public double precision(int[] actual, int[] predicted) {
        int tp = 0;
        int fp = 0;
        for (int i = 0; i < actual.length; i++) {
            if (predicted[i] == 1 && actual[i] == 1) {
                tp++;
            }
            if (predicted[i] == 1 && actual[i] == 0) {
                fp++;
            }
        }
        return tp * 1.0 / (tp + fp);
    }

    public double recall(int[] actual, int[] predicted) {
        int tp = 0;
        int fn = 0;
        for (int i = 0; i < actual.length; i++) {
            if (actual[i] == 1 && predicted[i] == 1) {
                tp++;
            }
            if (actual[i] == 1 && predicted[i] == 0) {
                fn++;
            }
        }
        return tp * 1.0 / (tp + fn);
    }

    public double f1(int[] actual, int[] predicted) {
        int tp = 0;
        int fp = 0;
        int fn = 0;
        for (int i = 0; i < actual.length; i++) {
            if (actual[i] == 1 && predicted[i] == 1) {
                tp++;
            } else if (actual[i] == 0 && predicted[i] == 1) {
                fp++;
            } else if (actual[i] == 1 && predicted[i] == 0) {
                fn++;
            }
        }
        return 2.0 * tp / (2 * tp + fp + fn);
    }
}
