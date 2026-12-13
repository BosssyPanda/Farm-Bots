public class Strategy {
    // Halve the columns by averaging neighbours. In every row, new column j is (row[2j] + row[2j + 1]) / 2
    // (whole-number division). When the number of columns is odd, the last column is copied as it is.
    // merge({{10, 20, 30}}) is {{15, 30}}.
    public int[][] merge(int[][] rows) {
        int cols = rows[0].length;
        int newCols = (cols + 1) / 2;
        int[][] merged = new int[rows.length][newCols];
        for (int r = 0; r < rows.length; r++) {
            for (int j = 0; j < cols / 2; j++) {
                merged[r][j] = (rows[r][2 * j] + rows[r][2 * j + 1]) / 2;
            }
            if (cols % 2 == 1) {
                merged[r][newCols - 1] = rows[r][cols - 1];
            }
        }
        return merged;
    }

    // Cut each feature's range into steps bands. A table with that many features has steps to the power
    // features different cells. gridCells(10, 3) is 1000. The answer can be very large, so it is a long.
    public long gridCells(int steps, int features) {
        long cells = 1;
        for (int i = 0; i < features; i++) {
            cells = cells * steps;
        }
        return cells;
    }
}
