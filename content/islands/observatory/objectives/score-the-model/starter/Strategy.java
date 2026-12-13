public class Strategy {
    // actual[i] is 1 when plot i was really diseased; predicted[i] is 1 when the model said diseased.
    // Return the share of plots the model got right: (TP + TN) / n. For {1, 1, 0, 0} and {1, 0, 1, 0} that is 0.5.
    public double accuracy(int[] actual, int[] predicted) {
        return 0.0;
    }

    // Return TP / (TP + FP): of the plots flagged diseased, the share that really were. The example gives 0.5.
    public double precision(int[] actual, int[] predicted) {
        return 0.0;
    }

    // Return TP / (TP + FN): of the plots that really were diseased, the share the model found. The example gives 0.5.
    public double recall(int[] actual, int[] predicted) {
        return 0.0;
    }

    // Return 2 * precision * recall / (precision + recall). The example gives 0.5.
    public double f1(int[] actual, int[] predicted) {
        return 0.0;
    }
}
