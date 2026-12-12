public class Strategy {
    // Return 1 * 2 * ... * n. factorial(0) is 1.
    public int factorial(int n) {
        if (n <= 1) {
            return n;
        }
        return n * factorial(n - 1);
    }
}
