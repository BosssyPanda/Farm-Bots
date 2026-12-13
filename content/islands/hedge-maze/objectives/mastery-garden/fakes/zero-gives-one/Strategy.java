public class Strategy {
    // Return 1 + 2 + ... + n. sumTo(0) is 0.
    public int sumTo(int n) {
        if (n <= 1) {
            return 1;
        }
        return n + sumTo(n - 1);
    }
}
