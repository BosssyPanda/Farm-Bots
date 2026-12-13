public class Strategy {
    // Return 1 + 2 + ... + n. sumTo(0) is 0. This one loops: it never calls itself.
    public int sumTo(int n) {
        int total = 0;
        for (int i = 1; i <= n; i++) {
            total = total + i;
        }
        return total;
    }
}
