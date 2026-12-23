public class Strategy {
    public int recallPercent(int[] actual, int[] predicted) {
        int tp = 0;
        int fn = 0;
        for (int i = 0; i < actual.length; i++) {
            if (actual[i] == 1 && predicted[i] == 1) {
                tp++;
            } else if (actual[i] == 1) {
                fn++;
            }
        }
        return tp * 100 / (tp + fn);
    }
}
