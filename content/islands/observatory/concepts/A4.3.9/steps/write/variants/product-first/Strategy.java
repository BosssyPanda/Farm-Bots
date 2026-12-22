public class Strategy {
    public int[][] convolve(int[][] field, int[][] kernel) {
        int size = kernel.length;
        int rows = field.length - size + 1;
        int cols = field[0].length - size + 1;
        int[][] out = new int[rows][cols];
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                int sum = 0;
                for (int i = 0; i < size; i++) {
                    //<edit>
                    for (int j = 0; j < size; j++) {
                        sum = kernel[i][j] * field[r + i][c + j] + sum;
                    }
                    //</edit>
                }
                out[r][c] = sum;
            }
        }
        return out;
    }
}
