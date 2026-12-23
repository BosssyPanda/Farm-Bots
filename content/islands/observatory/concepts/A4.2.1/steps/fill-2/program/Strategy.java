public class Strategy {
    public int countOutliers(int[] readings, int mean, int limit) {
        int count = 0;
        for (int i = 0; i < readings.length; i++) {
            if (Math.________(readings[i] - mean) ________ limit) {
                count++;
            }
        }
        return ________;
    }
}
