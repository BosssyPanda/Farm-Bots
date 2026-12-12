public class Strategy {
    // Return 1 + 2 + ... + n. sumTo(0) is 0.
    public int sumTo(int n) {
        if (n == 0) {
            return 0;
        }
        return n + sumTo(n - 1);
    }
}
