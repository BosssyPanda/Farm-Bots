public class Strategy {
    public int total(int[][] grid) {
        int total = 0;
        for (int row = 0; row < grid.length; row++) {
            for (int col = 0; col < grid[row].length; col++) {
                //<edit>
                total = total + grid[row][col];
                //</edit>
            }
        }
        return total;
    }
}
