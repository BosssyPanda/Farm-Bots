public class Strategy {
    // actual is the truth. predicted is what the model said.
    // Precision: of the plots the model flagged as diseased, the share that really were.
    public int percent(int[] actual, int[] predicted) {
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
        return tp * 100 / (tp + fp);
    }
}
