public class Strategy {
    // staticCost: a static router always uses route fixed. -1 means that route is down.
    public int staticCost(int[] costs, int fixed, int[] up) {
        if (up[fixed] == 1) {
            return costs[fixed];
        }
        return -1;
    }

    // dynamicCost: a dynamic router uses the cheapest route that works. -1 means none works.
    public int dynamicCost(int[] costs, int[] up) {
        int best = -1;
        for (int r = 0; r < costs.length; r++) {
            if (up[r] == 1 && (best == -1 || costs[r] < best)) {
                best = costs[r];
            }
        }
        return best;
    }
}
