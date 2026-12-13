public class Strategy {
    public long score(int[][] rows, int[] harvest, int column) {
        long sumX = 0;
        long sumY = 0;
        long sumXY = 0;
        for (int r = 0; r < rows.length; r++) {
            long x = rows[r][column];
            long y = harvest[r];
            sumX = sumX + x;
            sumY = sumY + y;
            sumXY = sumXY + x * y;
        }
        long n = rows.length;
        long result = n * sumXY - sumX * sumY;
        if (result < 0) {
            result = -result;
        }
        return result;
    }

    public int bestFeature(int[][] rows, int[] harvest) {
        int best = 0;
        long bestScore = score(rows, harvest, 0);
        for (int c = 1; c < rows[0].length; c++) {
            long s = score(rows, harvest, c);
            if (s > bestScore) {
                bestScore = s;
                best = c;
            }
        }
        return best;
    }
}
