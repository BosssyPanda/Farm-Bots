public class Strategy {
    // Return the total of 1 month across all shops. sales[shop][month] is the crates 1 shop sold in 1 month.
    // For sales {{3, 1, 4}, {2, 5, 1}} and month 1 the answer is 6.
    public int slice(int[][] sales, int month) {
        int total = 0;
        for (int shop = 0; shop < sales.length; shop++) {
            total = total + sales[shop][month];
        }
        return total;
    }

    // Return the total of 1 shop across all months. For the same sales and shop 0 the answer is 8.
    public int rollUp(int[][] sales, int shop) {
        int total = 0;
        for (int month = 0; month < sales[shop].length; month++) {
            total = total + sales[shop][month];
        }
        return total;
    }

    // Return how many values lie more than maxGap away from the average of the list.
    // The average is the total divided by the number of values, as a whole number.
    // For {20, 22, 21, 80, 19, 20} and maxGap 15 the average is 30 and the answer is 1.
    public int countAnomalies(int[] values, int maxGap) {
        int sum = 0;
        for (int i = 0; i < values.length; i++) {
            sum = sum + values[i];
        }
        int average = sum / values.length;
        int odd = 0;
        for (int i = 0; i < values.length; i++) {
            if (Math.abs(values[i] - average) > maxGap) {
                odd++;
            }
        }
        return odd;
    }
}
