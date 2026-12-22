public class Strategy {
    // percent returns the share of one village's requests that the rule approved, as a whole number.
    // Fairness check: work it out for each village on its own, never for all requests together.
    public int percent(int[] village, int[] approved, int group) {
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
