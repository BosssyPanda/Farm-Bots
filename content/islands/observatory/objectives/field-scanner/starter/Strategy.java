public class Strategy {
    // Slide the square kernel over the field one cell at a time, staying inside the edges.
    // out[r][c] is the sum of field[r + i][c + j] * kernel[i][j]. The output has (rows - k + 1) by (columns - k + 1) cells.
    // convolve({{1, 2}, {3, 4}}, {{1, 0}, {0, 1}}) is {{5}}. This starter returns an empty table.
    public int[][] convolve(int[][] field, int[][] kernel) {
        return new int[0][0];
    }

    // 2 x 2 max pooling: cut the map into 2 x 2 blocks (its rows and columns are even) and keep the largest number
    // of each block. pool({{1, 5}, {2, 3}}) is {{5}}. This starter returns an empty table.
    public int[][] pool(int[][] map) {
        return new int[0][0];
    }
}
