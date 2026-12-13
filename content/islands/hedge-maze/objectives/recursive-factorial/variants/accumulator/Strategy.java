public class Strategy {
    // Return 1 * 2 * ... * n. factorial(0) is 1.
    public int factorial(int n) {
        return multiply(n, 1);
    }

    // Multiplies product by n, n - 1, ..., 1.
    private int multiply(int n, int product) {
        if (n == 0) {
            return product;
        }
        return multiply(n - 1, product * n);
    }
}
