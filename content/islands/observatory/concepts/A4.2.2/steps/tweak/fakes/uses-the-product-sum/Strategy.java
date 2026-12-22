public class Strategy {
    // long holds whole numbers far bigger than int can hold.
    // The score is n * (sum of x * y) - (sum of x) * (sum of y), made positive.
    public long strength(int[] x, int[] y) {
        long n = x.length;
        long sumX = 0;
        long sumY = 0;
        long sumXY = 0;
        for (int i = 0; i < x.length; i++) {
            sumX = sumX + x[i];
            sumY = sumY + y[i];
            sumXY = sumXY + x[i] * y[i];
        }
        long score = n * sumXY - sumX * /*<edit>*/sumXY/*</edit>*/;
        if (score < 0) {
            score = -score;
        }
        return score;
    }
}
