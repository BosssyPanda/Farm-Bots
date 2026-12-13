public class Strategy {
    public boolean improved(int[] scores) {
        for (int i = 1; i < scores.length; i++) {
            if (scores[i] <= scores[i - 1]) {
                return false;
            }
        }
        return true;
    }

    public int finalAverage(int[] scores) {
        int start = 0;
        if (improved(scores)) {
            start = scores.length / 2;
        }
        int sum = 0;
        for (int i = start; i < scores.length; i++) {
            sum = sum + scores[i];
        }
        return sum / (scores.length - start);
    }
}
