public class Strategy {
    public int gridSum(int[][] grid) {
        int sum = 0;
        for (int[] row : grid) {
            for (int cell : row) {
                sum += cell;
            }
        }
        return sum;
    }

    public int gridMax(int[][] grid) {
        int max = Integer.MIN_VALUE;
        for (int[] row : grid) {
            for (int cell : row) {
                if (cell > max) {
                    max = cell;
                }
            }
        }
        return max;
    }
}
