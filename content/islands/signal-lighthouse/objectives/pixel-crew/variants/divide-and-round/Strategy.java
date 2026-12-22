public class Strategy {
    public int countRounds(int pixels, int cores) {
        int rounds = pixels / cores;
        if (pixels % cores != 0) {
            rounds++;
        }
        return rounds;
    }

    public int busyCores(int pixels, int cores, int round) {
        int left = pixels;
        for (int r = 1; r < round; r++) {
            left = left - cores;
        }
        if (left < 0) {
            left = 0;
        }
        if (left > cores) {
            left = cores;
        }
        return left;
    }

    public int[] brighten(int[] pixels, int amount) {
        int[] result = pixels.clone();
        for (int i = 0; i < result.length; i++) {
            result[i] += amount;
        }
        return result;
    }
}
