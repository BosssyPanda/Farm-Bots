public class Strategy {
    // n stalls make n * (n - 1) / 2 pairs: each stall meets the stalls after it.
    // n * (n - 1) / 2 grows like n * n / 2. Dropping the constant 1 / 2 leaves O(n squared).
    public long pairChecks(int n) {
        long stalls = n;
        return stalls * (stalls - 1) / 2;
    }
}
