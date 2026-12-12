public class Strategy {
    // Return base multiplied by itself exp times. power(base, 0) is 1.
    public int power(int base, int exp) {
        return multiply(base, exp, 1);
    }

    // Multiplies product by base, exp more times.
    private int multiply(int base, int exp, int product) {
        if (exp == 0) {
            return product;
        }
        return multiply(base, exp - 1, product * base);
    }
}
