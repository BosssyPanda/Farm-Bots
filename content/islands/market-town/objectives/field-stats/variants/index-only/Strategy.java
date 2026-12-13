public class Strategy {
    public int average(int[] scores) {
        int total = 0;
        for (int score : scores) {
            total += score;
        }
        int average = total / scores.length;
        return average;
    }

    public int bestIndex(int[] scores) {
        int best = 0;
        for (int i = 1; i < scores.length; i++) {
            if (scores[i] > scores[best]) {
                best = i;
            }
        }
        return best;
    }
}
