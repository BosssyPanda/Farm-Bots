public class Strategy {
    // convolve({{1, 2, 3}, {4, 5, 6}}, {{1, 0}, {0, 1}}) is {{6, 8}}.
    public int[][] convolve(int[][] field, int[][] kernel) {
        int size = kernel.length;
        int rows = field.length - size + 1;
        int cols = field[0].length - size + 1;
        int[][] out = new int[rows][cols];
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                int sum = 0;
                for (int i = 0; i < size; i++) {
                    for (int j = 0; j < size; j++) {
                        sum = sum + field[r + i][c + j] * kernel[i][j];
                    }
                }
                out[r][c] = sum;
            }
        }
        return out;
    }
}
