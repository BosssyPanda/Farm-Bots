public class Strategy {
    // Return base multiplied by itself exp times. power(base, 0) is 1.
    public int power(int base, int exp) {
        if (exp <= 1) {
            return base;
        }
        return base * power(base, exp - 1);
    }
}
