public class Strategy {
    // Imputation fills a missing value with a sensible one. Here that value is mean.
    public int[] fillWith(int[] readings, int mean) {
        int[] filled = new int[readings.length];
        for (int i = 0; i < readings.length; i++) {
            filled[i] = readings[i];
            //<edit>
            // Write the if block: when readings[i] is -1, store mean in filled[i].
            //</edit>
        }
        return filled;
    }
}
