public class Strategy {
    public int average(int[] scores) {
        int total = 0;
        for (int i = 0; i < scores.length; i++) {
            total = total + scores[i];
        }
        double exact = (double) total / scores.length;
        return (int) Math.round(exact);
    }

    public int bestIndex(int[] scores) {
        int max = scores[0];
        int maxIndex = 0;
        for (int i = 1; i < scores.length; i++) {
            if (scores[i] > max) {
                max = scores[i];
                maxIndex = i;
            }
        }
        return maxIndex;
    }
}
