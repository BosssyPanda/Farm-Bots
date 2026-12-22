public class Strategy {
    public int percent(int[] village, int[] approved, int group) {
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

    // percent is the rate of one village in whole numbers. Return how far apart the rates of Hill and Dale are.
    public int gap(int[] village, int[] approved) {
        int hill = percent(village, approved, 0);
        int dale = percent(village, approved, 1);
        int difference = 0;
        //<edit>
        // Set difference to the gap between hill and dale. It must never be negative.
        //</edit>
        return difference;
    }
}
