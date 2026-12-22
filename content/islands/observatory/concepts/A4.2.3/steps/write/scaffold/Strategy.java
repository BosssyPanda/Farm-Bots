public class Strategy {
    public int[] mergeRow(int[] row) {
        int[] merged = new int[(row.length + 1) / 2];
        for (int j = 0; j < row.length / 2; j++) {
            merged[j] = (row[2 * j] + row[2 * j + 1]) / 2;
        }
        //<edit>
        // When row.length is odd, copy the last column of row as it is into merged.
        //</edit>
        return merged;
    }
}
