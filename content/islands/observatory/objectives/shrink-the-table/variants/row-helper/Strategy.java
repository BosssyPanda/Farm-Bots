public class Strategy {
    public int[] mergeRow(int[] row) {
        int[] merged = new int[(row.length + 1) / 2];
        for (int j = 0; j < merged.length; j++) {
            if (2 * j + 1 < row.length) {
                merged[j] = (row[2 * j] + row[2 * j + 1]) / 2;
            } else {
                merged[j] = row[2 * j];
            }
        }
        return merged;
    }

    public int[][] merge(int[][] rows) {
        int[][] merged = new int[rows.length][];
        for (int r = 0; r < rows.length; r++) {
            merged[r] = mergeRow(rows[r]);
        }
        return merged;
    }

    public long gridCells(int steps, int features) {
        long cells = 1;
        int left = features;
        while (left > 0) {
            cells = cells * steps;
            left--;
        }
        return cells;
    }
}
