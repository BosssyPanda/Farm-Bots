public class Strategy {
    // Return 1 * 2 * ... * n. factorial(0) is 1.
    public int factorial(int n) {
        return product(1, n);
    }

    // Multiplies from, from + 1, ..., n (1 when from is past n).
    private int product(int from, int n) {
        if (from > n) {
            return 1;
        }
        return from * product(from + 1, n);
    }
}
