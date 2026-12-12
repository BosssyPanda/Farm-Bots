public class Strategy {
    // Return base multiplied by itself exp times. power(base, 0) is 1.
    public int power(int base, int exp) {
        if (exp == 0) {
            return 1;
        }
        int half = power(base, exp / 2);
        if (exp % 2 == 0) {
            return half * half;
        }
        return half * half * base;
    }
}
