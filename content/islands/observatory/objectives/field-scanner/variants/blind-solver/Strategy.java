public class Strategy {
    public int[][] convolve(int[][] field, int[][] kernel) {
        int size = kernel.length;
        int[][] out = new int[field.length - size + 1][field[0].length - size + 1];
        for (int r = 0; r < out.length; r++) {
            for (int c = 0; c < out[0].length; c++) {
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

    public int[][] pool(int[][] map) {
        int[][] out = new int[map.length / 2][map[0].length / 2];
        for (int r = 0; r < out.length; r++) {
            for (int c = 0; c < out[0].length; c++) {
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
