public class Strategy {
    // ratePercent: the share, in whole numbers, of one village's requests that got water.
    // An empty village gets 0, so nothing divides by 0.
    public int ratePercent(int[] village, int[] approved, int group) {
        int asked = 0;
        int water = 0;
        for (int i = 0; i < village.length; i++) {
            if (village[i] == group) {
                asked++;
                water = water + approved[i];
            }
        }
        if (asked == 0) {
            return 0;
        }
        return 100 * water / asked;
    }

    // The gap is how far apart 2 rates are. Math.abs drops the sign: Math.abs(-5) is 5.
    public int rateGap(int[] village, int[] approved) {
        return Math.abs(ratePercent(village, approved, 0) - ratePercent(village, approved, 1));
    }
}
