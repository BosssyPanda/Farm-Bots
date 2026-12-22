public class Strategy {
    // rollUp totals 1 shop across all months of the table.
    // It skips the first month, so its total is too small.
    public int rollUp(int[][] sales, int shop) {
        int total = 0;
        for (int month = /*<edit>*/0/*</edit>*/; month < sales[shop].length; month++) {
            total = total + sales[shop][month];
        }
        return total;
    }
}
