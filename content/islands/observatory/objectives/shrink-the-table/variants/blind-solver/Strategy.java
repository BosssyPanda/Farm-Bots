public class Strategy {
    public int[][] merge(int[][] rows) {
        int cols = rows[0].length;
        int newCols = (cols + 1) / 2;
        int[][] out = new int[rows.length][newCols];
        for (int r = 0; r < rows.length; r++) {
            for (int j = 0; j < cols / 2; j++) {
                out[r][j] = (rows[r][2 * j] + rows[r][2 * j + 1]) / 2;
            }
            if (cols % 2 == 1) {
                out[r][newCols - 1] = rows[r][cols - 1];
            }
        }
        return out;
    }

    public long gridCells(int steps, int features) {
        long cells = 1;
        for (int i = 0; i < features; i++) {
            cells = cells * steps;
        }
        return cells;
    }
}
