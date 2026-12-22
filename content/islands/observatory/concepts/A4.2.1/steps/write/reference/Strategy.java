public class Strategy {
    // Imputation fills a missing value with a sensible one. Here that value is mean.
    public int[] fillWith(int[] readings, int mean) {
        int[] filled = new int[readings.length];
        for (int i = 0; i < readings.length; i++) {
            filled[i] = readings[i];
            //<edit>
            if (readings[i] == -1) {
                filled[i] = mean;
            }
            //</edit>
        }
        return filled;
    }
}
