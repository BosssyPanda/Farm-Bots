public class Strategy {
    // Reducing a whole row of features to 1 number is the strongest reduction.
    // A table is an array of rows: new int[3][4] makes a table of 3 rows and 4 columns.
    public int[] rowMeans(int[][] rows) {
        int[] means = new int[rows.length];
        for (int r = 0; r < rows.length; r++) {
            int sum = 0;
            for (int c = 0; c < rows[r].length; c++) {
                sum = sum + rows[r][c];
            }
            means[r] = sum / rows[0].length;
        }
        return means;
    }
}
