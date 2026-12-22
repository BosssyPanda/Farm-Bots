public class Strategy {
    // ratePercent returns a village's share of requests that got water, in whole numbers.
    // Work it out for each village on its own, never for all the requests together.
    public int ratePercent(int[] village, int[] approved, int group) {
        int asked = 0;
        int water = 0;
        for (int i = 0; i < village.length; i++) {
            if (village[i] == ________) {
                asked++;
                water = water + ________;
            }
        }
        if (asked == 0) {
            return 0;
        }
        return 100 * water / ________;
    }
}
