public class Main {
    public static void main(String[] args) {
        int[] counts = new int[3];
        counts[1] = 5;
        counts[2] = counts[1] * 2;
        int[][] grid = new int[2][2];
        for (int r = 0; r < 2; r++) {
            for (int c = 0; c < 2; c++) {
                grid[r][c] = r * 10 + c;
            }
        }
        int sum = grid[1][0] + counts[2];
        System.out.println(sum);
    }
}
