public class Strategy {
    // How strongly a column moves with the harvest: n * (sum of x * y) - (sum of x) * (sum of y), made positive.
    // x is the column's values, y the harvests, n the number of seasons.
    // rows {{1}, {2}, {3}}, harvest {2, 4, 6}, column 0 is 3 * 28 - 6 * 12 = 12. Use long sums.
    public long score(int[][] rows, int[] harvest, int column) {
        return 0;
    }

    // The column with the largest score. When two columns tie, return the lower column.
    // Example: scores 5, 9, 9 give column 1.
    public int bestFeature(int[][] rows, int[] harvest) {
        return 0;
    }
}
