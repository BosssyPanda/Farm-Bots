public class Strategy {
    public int gridSum(int[][] grid) {
        int gridSum = 0;
        for (int r = 0; r < grid.length; r++) {
            for (int c = 0; c < grid[r].length; c++) {
                gridSum += grid[r][c];
            }
        }
        return gridSum;
    }

    public int gridMax(int[][] grid) {
        int gridMax = grid[0][0];
        for (int r = 0; r < grid.length; r++) {
            for (int c = 0; c < grid[r].length; c++) {
                if (grid[r][c] > gridMax) {
                    gridMax = grid[r][c];
                }
            }
        }
        return gridMax;
    }
}
