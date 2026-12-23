public class Strategy {
    // The kernel moves 1 cell at a time. How far it moves each time is the stride: 1 here.
    // r, c: where the kernel sits. i, j: a spot inside the kernel.
    // The field cell under the kernel spot is [r + i][c + j].
    public int[][] convolve(int[][] field, int[][] kernel) {
        int size = kernel.length;
        int rows = field.length - size + ________;
        int cols = field[0].length - size + 1;
        int[][] out = new int[rows][cols];
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                int sum = 0;
                for (int i = 0; i < size; i++) {
                    for (int j = 0; j < size; j++) {
                        sum = sum + field[r + ________][c + ________] * kernel[i][j];
                    }
                }
                out[r][c] = sum;
            }
        }
        return out;
    }
}
