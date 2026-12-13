public class Strategy {
    public boolean improved(int[] scores) {
        boolean improved = true;
        for (int i = 1; i < scores.length; i++) {
            if (scores[i] < scores[i - 1]) {
                improved = false;
            }
        }
        return improved;
    }

    public int finalAverage(int[] scores) {
        boolean rising = true;
        int i = 1;
        while (rising && i < scores.length) {
            if (scores[i] < scores[i - 1]) {
                rising = false;
            }
            i++;
        }
        int start;
        if (rising) {
            start = scores.length / 2;
        } else {
            start = 0;
        }
        int sum = 0;
        int count = 0;
        for (int j = start; j < scores.length; j++) {
            sum += scores[j];
            count++;
        }
        return sum / count;
    }
}
