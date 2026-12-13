public class Strategy {
    public boolean improved(int[] scores) {
        for (int i = 1; i < scores.length; i++) {
            if (scores[i] < scores[i - 1]) {
                return false;
            }
        }
        return true;
    }

    public int finalAverage(int[] scores) {
        int end = scores.length;
        if (improved(scores)) {
            end = (scores.length + 1) / 2;
        }
        int sum = 0;
        for (int i = 0; i < end; i++) {
            sum = sum + scores[i];
        }
        return sum / end;
    }
}
