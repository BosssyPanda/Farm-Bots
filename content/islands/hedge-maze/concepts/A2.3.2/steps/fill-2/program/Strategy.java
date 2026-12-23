public class Strategy {
    public int shortfall(int[] rating, int[] need) {
        int missing = 0;
        for (int j = 0; j < need.length; j++) {
            if (rating[j] ________ need[j]) {
                missing = missing + ________ - rating[j];
            }
        }
        return ________;
    }
}
