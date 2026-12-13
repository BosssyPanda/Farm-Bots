public class Strategy {
    // Return 1 * 2 * ... * n. factorial(0) is 1. This one loops: it never calls itself.
    public int factorial(int n) {
        int result = 1;
        for (int i = 2; i <= n; i++) {
            result = result * i;
        }
        return result;
    }
}
