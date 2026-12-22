public class Strategy {
    public int sumDoubles(int n) {
        if (n == 0) {
            return 0;
        }
        return 2 * n + sumDoubles(n - 1);
    }
}
