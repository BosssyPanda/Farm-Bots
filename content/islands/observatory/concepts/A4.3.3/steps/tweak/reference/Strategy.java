public class Strategy {
    // Recall: of the plots that really were diseased, the share the model found.
    // Those plots are the true positives (tp) and the false negatives (fn).
    // The (double) cast turns tp into a decimal first, so the division keeps its fraction.
    public double recall(int tp, int fp, int fn) {
        return (double) tp / (tp + /*<edit>*/fn/*</edit>*/);
    }
}
