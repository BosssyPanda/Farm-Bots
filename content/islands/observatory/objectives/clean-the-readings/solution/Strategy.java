public class Strategy {
    // Keep only the good readings (0 to 100), in order. Drop every -1 (missed) and every value above 100 (outlier).
    // clean({40, -1, 250, 55}) is {40, 55}.
    public int[] clean(int[] readings) {
        int count = 0;
        for (int i = 0; i < readings.length; i++) {
            if (readings[i] >= 0 && readings[i] <= 100) {
                count++;
            }
        }
        int[] kept = new int[count];
        int next = 0;
        // Write the 2nd loop (4 lines): copy each good reading into the next free place of kept.
        for (int i = 0; i < readings.length; i++) {
            if (readings[i] >= 0 && readings[i] <= 100) {
                kept[next] = readings[i];
                next++;
            }
        }
        return kept;
    }

    // The list holds good readings and -1 gaps, with at least one good reading. Replace each gap with the mean of
    // the good readings (their sum divided by their count, whole-number division). Same length back.
    // fillGaps({40, -1, 55}) is {40, 47, 55}.
    public int[] fillGaps(int[] readings) {
        int sum = 0;
        int good = 0;
        for (int i = 0; i < readings.length; i++) {
            if (readings[i] != -1) {
                sum = sum + readings[i];
                good++;
            }
        }
        int mean = sum / good;
        int[] filled = new int[readings.length];
        for (int i = 0; i < readings.length; i++) {
            filled[i] = readings[i];
            // Write the if block (2 lines): when readings[i] is -1, store mean in filled[i].
            if (readings[i] == -1) {
                filled[i] = mean;
            }
        }
        return filled;
    }

    // All readings are good (at least one). Stretch them onto 0 to 100: each becomes (value - min) * 100 / (max - min).
    // When every value is the same, each becomes 0. rescale({20, 30, 40}) is {0, 50, 100}.
    public int[] rescale(int[] readings) {
        int min = readings[0];
        int max = readings[0];
        for (int i = 1; i < readings.length; i++) {
            if (readings[i] < min) {
                min = readings[i];
            }
            if (readings[i] > max) {
                max = readings[i];
            }
        }
        int[] scaled = new int[readings.length];
        // Write 2 things (4 lines): when max equals min return scaled (every value stays 0),
        // then a loop that stores (value - min) * 100 / (max - min) for every reading.
        if (max == min) {
            return scaled;
        }
        for (int i = 0; i < readings.length; i++) {
            scaled[i] = (readings[i] - min) * 100 / (max - min);
        }
        return scaled;
    }
}
