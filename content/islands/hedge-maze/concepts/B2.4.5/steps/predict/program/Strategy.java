// sumDoubles(4) waits for sumDoubles(3), which waits for sumDoubles(2), and so on.
// The waiting calls form the call stack: a pile with the newest call on top.
// The top call returns first. Then the call below it can finish.
// To trace it, write each call down, then each answer as the calls return.
public class Strategy {
    public int sumDoubles(int n) {
        if (n == 0) {
            return 0;
        }
        return 2 * n + sumDoubles(n - 1);
    }
}
