public class Strategy {
    // Slide the square kernel over the field one cell at a time, staying inside the edges.
    // out[r][c] is the sum of field[r + i][c + j] * kernel[i][j]. The output has (rows - k + 1) by (columns - k + 1) cells.
    // convolve({{1, 2}, {3, 4}}, {{1, 0}, {0, 1}}) is {{5}}.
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

    // 2 x 2 max pooling: cut the map into 2 x 2 blocks (its rows and columns are even) and keep the largest number
    // of each block. pool({{1, 5}, {2, 3}}) is {{5}}.
    public int[][] pool(int[][] map) {
        int rows = map.length / 2;
        int cols = map[0].length / 2;
        int[][] out = new int[rows][cols];
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                int top = Math.max(map[2 * r][2 * c], map[2 * r][2 * c + 1]);
                int bottom = Math.max(map[2 * r + 1][2 * c], map[2 * r + 1][2 * c + 1]);
                out[r][c] = Math.max(top, bottom);
            }
        }
        return out;
    }
}
