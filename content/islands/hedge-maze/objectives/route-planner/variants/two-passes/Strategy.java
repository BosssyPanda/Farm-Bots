public class Strategy {
    // The dynamic router looks for the first working route, then checks the others against it.
    public int staticCost(int[] costs, int fixed, int[] up) {
        return up[fixed] == 1 ? costs[fixed] : -1;
    }

    public int dynamicCost(int[] costs, int[] up) {
        int best = -1;
        for (int r = 0; r < costs.length; r++) {
            if (up[r] == 1) {
                if (best == -1) {
                    best = costs[r];
                } else if (costs[r] < best) {
                    best = costs[r];
                }
            }
        }
        return best;
    }

    public int routersInformed(int[] hops, int rounds) {
        int outside = 0;
        for (int r = 0; r < hops.length; r++) {
            if (hops[r] > rounds) {
                outside++;
            }
        }
        return hops.length - outside;
    }

    public int entriesToSet(int routers) {
        int entries = 0;
        for (int r = 0; r < routers; r++) {
            entries = entries + routers - 1;
        }
        return entries;
    }
}
