public class Strategy {
    public double accuracy(int[] actual, int[] predicted) {
        int right = 0;
        for (int i = 0; i < actual.length; i++) {
            if (actual[i] == predicted[i]) {
                right++;
            }
        }
        return (double) right / actual.length;
    }

    public double precision(int[] actual, int[] predicted) {
        int tp = 0;
        int fp = 0;
        for (int i = 0; i < actual.length; i++) {
            if (actual[i] == 1 && predicted[i] == 1) {
                tp++;
            }
            if (actual[i] == 0 && predicted[i] == 1) {
                fp++;
            }
        }
        return (double) tp / (tp + fp);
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
        return (double) tp / (tp + fn);
    }

    public double f1(int[] actual, int[] predicted) {
        double p = precision(actual, predicted);
        double r = recall(actual, predicted);
        return 2 * p * r / (p + r);
    }
}
