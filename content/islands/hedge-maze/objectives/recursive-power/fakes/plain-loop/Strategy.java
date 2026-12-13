public class Strategy {
    // Return base multiplied by itself exp times. power(base, 0) is 1. This one loops: it never calls itself.
    public int power(int base, int exp) {
        int result = 1;
        for (int i = 0; i < exp; i++) {
            result = result * base;
        }
        return result;
    }
}
