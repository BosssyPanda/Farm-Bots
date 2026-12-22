public class Strategy {
    // Imputation fills a missing value with a sensible one, such as the mean.
    // The mean is the sum of the good readings divided by how many there are.
    // A good reading is 0 to 100. This method works out the mean.
    public int meanOfGood(int[] readings) {
        int sum = 0;
        int good = 0;
        for (int i = 0; i < readings.length; i++) {
            if (readings[i] >= 0 && readings[i] <= 100) {
                sum = sum + readings[i];
                good++;
            }
        }
        return sum / good;
    }
}
