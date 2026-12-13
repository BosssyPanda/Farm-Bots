public class Strategy {
    public long score(int[][] rows, int[] harvest, int column) {
        long sumX = 0;
        long sumY = 0;
        long sumXY = 0;
        int r = 0;
        while (r < rows.length) {
            long x = rows[r][column];
            long y = harvest[r];
            sumX = sumX + x;
            sumY = sumY + y;
            sumXY = sumXY + x * y;
            r++;
        }
        return Math.abs(rows.length * sumXY - sumX * sumY);
    }

    public int bestFeature(int[][] rows, int[] harvest) {
        int c = rows[0].length - 1;
        int best = c;
        long bestScore = score(rows, harvest, c);
        while (c > 0) {
            c--;
            long s = score(rows, harvest, c);
            if (s >= bestScore) {
                best = c;
                bestScore = s;
            }
        }
        return best;
    }
}
