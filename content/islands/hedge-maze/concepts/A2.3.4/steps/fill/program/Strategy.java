public class Strategy {
    // dynamicCost: a dynamic router uses the cheapest route that works. -1 means none works.
    // best is the lowest cost seen so far.
    public int dynamicCost(int[] costs, int[] up) {
        int best = -1;
        for (int r = 0; r < costs.length; r++) {
            if (up[r] == ________ && (best == -1 || costs[r] < ________)) {
                best = ________;
            }
        }
        return best;
    }
}
