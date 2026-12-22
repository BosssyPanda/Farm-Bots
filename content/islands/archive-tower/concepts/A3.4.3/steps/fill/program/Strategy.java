public class Strategy {
    // countAnomalies counts the values more than maxGap away from the average.
    // Anomaly detection is a data mining technique.
    public int countAnomalies(int[] values, int maxGap) {
        int sum = 0;
        for (int i = 0; i < values.length; i++) {
            sum = sum + values[i];
        }
        int average = sum / ________;
        int odd = 0;
        for (int i = 0; i < values.length; i++) {
            if (Math.abs(values[i] - ________) > maxGap) {
                ________++;
            }
        }
        return odd;
    }
}
