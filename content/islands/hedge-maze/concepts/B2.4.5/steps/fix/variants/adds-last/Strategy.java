public class Strategy {
    public int sumDoubles(int n) {
        if (n == 0) {
            return 0;
        }
        return sumDoubles(n - 1) + 2 * n;
    }
}
