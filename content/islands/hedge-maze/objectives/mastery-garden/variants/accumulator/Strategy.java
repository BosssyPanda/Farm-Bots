public class Strategy {
    // Return 1 + 2 + ... + n. sumTo(0) is 0.
    public int sumTo(int n) {
        return addUp(n, 0);
    }

    // Adds n, n - 1, ..., 1 onto total.
    private int addUp(int n, int total) {
        if (n == 0) {
            return total;
        }
        return addUp(n - 1, total + n);
    }
}
