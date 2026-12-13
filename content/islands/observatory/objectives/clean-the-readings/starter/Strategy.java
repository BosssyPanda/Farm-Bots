public class Strategy {
    // Keep only the good readings (0 to 100), in order. Drop every -1 (missed) and every value above 100 (outlier).
    // clean({40, -1, 250, 55}) is {40, 55}.
    public int[] clean(int[] readings) {
        return new int[0];
    }

    // The list holds good readings and -1 gaps, with at least one good reading. Replace each gap with the mean of
    // the good readings (their sum divided by their count, whole-number division). Same length back.
    // fillGaps({40, -1, 55}) is {40, 47, 55}.
    public int[] fillGaps(int[] readings) {
        return new int[0];
    }

    // All readings are good (at least one). Stretch them onto 0 to 100: each becomes (value - min) * 100 / (max - min).
    // When every value is the same, each becomes 0. rescale({20, 30, 40}) is {0, 50, 100}.
    public int[] rescale(int[] readings) {
        return new int[0];
    }
}
