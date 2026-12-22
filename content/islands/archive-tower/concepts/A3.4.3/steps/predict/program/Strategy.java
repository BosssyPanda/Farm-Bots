public class Strategy {
    // slice fixes 1 month and totals it across all shops.
    public int slice(int[][] sales, int month) {
        int total = 0;
        for (int shop = 0; shop < sales.length; shop++) {
            total = total + sales[shop][month];
        }
        return total;
    }

    // rollUp totals 1 shop across all months.
    public int rollUp(int[][] sales, int shop) {
        int total = 0;
        for (int month = 0; month < sales[shop].length; month++) {
            total = total + sales[shop][month];
        }
        return total;
    }
}
