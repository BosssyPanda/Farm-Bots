public class Strategy {
    // Accuracy: the share of all plots the model got right.
    // The right plots are the true positives (tp) and the true negatives (tn).
    public double accuracy(int tp, int tn, int fp, int fn) {
        int right = tp + tn;
        int all = tp + tn + fp + fn;
        return (double) (right / all);
    }
}
