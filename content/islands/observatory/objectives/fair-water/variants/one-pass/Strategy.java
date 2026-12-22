public class Strategy {
    // Both villages are counted in one loop: index 0 is Hill and index 1 is Dale.
    public double approvalRate(int[] village, int[] approved, int group) {
        int[] asked = new int[2];
        int[] water = new int[2];
        for (int i = 0; i < village.length; i++) {
            asked[village[i]]++;
            water[village[i]] = water[village[i]] + approved[i];
        }
        return 1.0 * water[group] / asked[group];
    }

    public double gap(int[] village, int[] approved) {
        double difference = approvalRate(village, approved, 0) - approvalRate(village, approved, 1);
        if (difference < 0) {
            difference = -difference;
        }
        return difference;
    }

    public boolean isUnfair(int[] village, int[] approved, double limit) {
        return gap(village, approved) > limit;
    }
}
