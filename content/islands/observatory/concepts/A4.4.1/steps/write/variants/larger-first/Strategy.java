public class Strategy {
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

    // ratePercent is a village's rate in whole numbers. Return the gap of Hill and Dale.
    public int rateGap(int[] village, int[] approved) {
        int hill = ratePercent(village, approved, 0);
        int dale = ratePercent(village, approved, 1);
        int gapSize = 0;
        //<edit>
        gapSize = hill > dale ? hill - dale : dale - hill;
        //</edit>
        return gapSize;
    }
}
