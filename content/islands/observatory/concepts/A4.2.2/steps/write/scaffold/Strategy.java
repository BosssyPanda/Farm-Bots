public class Strategy {
    // rows[r][column] is the value of 1 feature in season r. harvest[r] is that season's label.
    // rows.length is the number of seasons. rows[0].length is the number of features.
    // long holds whole numbers far bigger than int can hold.
    public long score(int[][] rows, int[] harvest, int column) {
        long sumX = 0;
        long sumY = 0;
        long sumXY = 0;
        for (int r = 0; r < rows.length; r++) {
            //<edit>
            // Write 3 lines: add to sumX, sumY and sumXY.
            //</edit>
        }
        long score = rows.length * sumXY - sumX * sumY;
        if (score < 0) {
            score = -score;
        }
        return score;
    }
}
