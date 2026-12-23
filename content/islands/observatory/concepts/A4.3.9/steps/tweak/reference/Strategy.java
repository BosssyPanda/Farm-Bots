public class Strategy {
    public int[][] pool(int[][] map) {
        int rows = map.length / 2;
        int cols = map[0].length / 2;
        int[][] out = new int[rows][cols];
        // Pooling shrinks a map. Max pooling keeps the strongest value of each block.
        // The block for out[r][c] starts at row 2 * r and column 2 * c.
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                int top = Math.max(map[2 * r][2 * c], map[2 * r][2 * c + 1]);
                int bottom = Math.max(map[2 * r + 1][2 * c], map[2 * r + 1][2 * c + 1]);
                out[r][c] = Math./*<edit>*/max/*</edit>*/(top, bottom);
            }
        }
        return out;
    }
}
