public class Strategy {
    // Return 1 + 2 + ... + n. sumTo(0) is 0.
    public int sumTo(int n) {
        return addFrom(1, n);
    }

    // Adds row, row + 1, ..., n (0 when row is past n).
    private int addFrom(int row, int n) {
        if (row > n) {
            return 0;
        }
        return row + addFrom(row + 1, n);
    }
}
