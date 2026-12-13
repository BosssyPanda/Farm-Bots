public class Strategy {
    // How many plots have this actual value and this predicted value.
    public int count(int[] actual, int[] predicted, int a, int p) {
        int total = 0;
        for (int i = 0; i < actual.length; i++) {
            if (actual[i] == a && predicted[i] == p) {
                total++;
            }
        }
        return total;
    }

    // Return the share of plots the model got right: (TP + TN) / n. For {1, 1, 0, 0} and {1, 0, 1, 0} that is 0.5.
    public double accuracy(int[] actual, int[] predicted) {
        int right = count(actual, predicted, 1, 1) + count(actual, predicted, 0, 0);
        return (double) right / actual.length;
    }

    // Return TP / (TP + FP): of the plots flagged diseased, the share that really were. The example gives 0.5.
    public double precision(int[] actual, int[] predicted) {
        int tp = count(actual, predicted, 1, 1);
        int fp = count(actual, predicted, 0, 1);
        return (double) tp / (tp + fp);
    }

    // Return TP / (TP + FN): of the plots that really were diseased, the share the model found. The example gives 0.5.
    public double recall(int[] actual, int[] predicted) {
        int tp = count(actual, predicted, 1, 1);
        int fn = count(actual, predicted, 1, 0);
        return (double) tp / (tp + fn);
    }

    // Return 2 * precision * recall / (precision + recall). The example gives 0.5.
    public double f1(int[] actual, int[] predicted) {
        double p = precision(actual, predicted);
        double r = recall(actual, predicted);
        return 2 * p * r / (p + r);
    }
}
