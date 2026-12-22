public class Strategy {
    public int[] mergeRow(int[] row) {
        int[] merged = new int[(row.length + 1) / 2];
        for (int j = 0; j < row.length / 2; j++) {
            merged[j] = (row[2 * j] + row[2 * j + 1]) / 2;
        }
        //<edit>
        if (merged.length * 2 > row.length) {
            merged[merged.length - 1] = row[row.length - 1];
        }
        //</edit>
        return merged;
    }
}
