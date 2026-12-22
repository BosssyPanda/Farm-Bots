public class Strategy {
    // The total of 1 medium has its own method, and the repeaters come from a division.
    public int signalLeft(int strength, int lossPerUnit, int distance) {
        return Math.max(0, strength - lossPerUnit * distance);
    }

    public int repeatersNeeded(int distance, int range) {
        return (distance - 1) / range;
    }

    private int total(int[] medium, int[] weights) {
        int sum = 0;
        for (int j = 0; j < weights.length; j++) {
            sum = sum + weights[j] * medium[j];
        }
        return sum;
    }

    public int bestMedium(int[][] media, int[] weights) {
        int best = 0;
        for (int m = 1; m < media.length; m++) {
            if (total(media[m], weights) > total(media[best], weights)) {
                best = m;
            }
        }
        return best;
    }
}
