public class Strategy {
    public int slice(int[][] sales, int month) {
        int total = 0;
        for (int[] row : sales) {
            total = total + row[month];
        }
        return total;
    }

    public int rollUp(int[][] sales, int shop) {
        int total = 0;
        for (int sold : sales[shop]) {
            total = total + sold;
        }
        return total;
    }

    // Each value is compared with the average as the loop counts it.
    public int countAnomalies(int[] values, int maxGap) {
        int sum = 0;
        for (int value : values) {
            sum = sum + value;
        }
        int average = sum / values.length;
        int odd = 0;
        for (int value : values) {
            int away = value - average;
            if (away < 0) {
                away = -away;
            }
            if (away > maxGap) {
                odd = odd + 1;
            }
        }
        return odd;
    }
}
