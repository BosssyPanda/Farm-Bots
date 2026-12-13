public class Strategy {
    // How strongly a column moves with the harvest: n * (sum of x * y) - (sum of x) * (sum of y), made positive.
    // x is the column's values, y the harvests, n the number of seasons.
    // rows {{1}, {2}, {3}}, harvest {2, 4, 6}, column 0 is 3 * 28 - 6 * 12 = 12. Use long sums.
    public long score(int[][] rows, int[] harvest, int column) {
        long n = rows.length;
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
        long score = n * sumXY - sumX * sumY;
        if (score < 0) {
            score = -score;
        }
        return score;
    }

    // The column with the largest score. When two columns tie, return the lower column.
    // Example: scores 5, 9, 9 give column 1.
    public int bestFeature(int[][] rows, int[] harvest) {
        int best = 0;
        long bestScore = score(rows, harvest, 0);
        for (int c = 1; c < rows[0].length; c++) {
            long s = score(rows, harvest, c);
            if (s > bestScore) {
                best = c;
                bestScore = s;
            }
        }
        return best;
    }
}
