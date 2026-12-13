public class Strategy {
    // Return one output cell: the kernel laid over the field with its top-left corner at row r, column c.
    private int cell(int[][] field, int[][] kernel, int r, int c) {
        int sum = 0;
        for (int i = 0; i < kernel.length; i++) {
            for (int j = 0; j < kernel.length; j++) {
                sum = sum + field[r + i][c + j] * kernel[i][j];
            }
        }
        return sum;
    }

    // Slide the square kernel over the field one cell at a time, staying inside the edges.
    // out[r][c] is the sum of field[r + i][c + j] * kernel[i][j]. The output has (rows - k + 1) by (columns - k + 1) cells.
    // convolve({{1, 2}, {3, 4}}, {{1, 0}, {0, 1}}) is {{5}}.
    public int[][] convolve(int[][] field, int[][] kernel) {
        int[][] out = new int[field.length - kernel.length + 1][field[0].length - kernel.length + 1];
        for (int r = 0; r < out.length; r++) {
            for (int c = 0; c < out[r].length; c++) {
                out[r][c] = cell(field, kernel, r, c);
            }
        }
        return out;
    }

    // 2 x 2 max pooling: cut the map into 2 x 2 blocks (its rows and columns are even) and keep the largest number
    // of each block. pool({{1, 5}, {2, 3}}) is {{5}}.
    public int[][] pool(int[][] map) {
        int[][] out = new int[map.length / 2][map[0].length / 2];
        for (int r = 0; r < out.length; r++) {
            for (int c = 0; c < out[r].length; c++) {
                int best = map[2 * r][2 * c];
                for (int i = 0; i < 2; i++) {
                    for (int j = 0; j < 2; j++) {
                        if (map[2 * r + i][2 * c + j] > best) {
                            best = map[2 * r + i][2 * c + j];
                        }
                    }
                }
                out[r][c] = best;
            }
        }
        return out;
    }
}
