public class Strategy {
    // costs[r] is the cost of route r and up[r] is 1 when it works. A static router always uses route fixed.
    // Return the cost of that route, or -1 when it is down. For {7, 4, 9, 6}, {1, 0, 1, 1} and fixed 1 it is -1.
    public int staticCost(int[] costs, int fixed, int[] up) {
        if (up[fixed] == 1) {
            return costs[fixed];
        }
        return -1;
    }

    // A dynamic router uses the cheapest route that works. Return its cost, or -1 when no route works.
    // For {7, 4, 9, 6} and {1, 0, 1, 1} it is 6.
    public int dynamicCost(int[] costs, int[] up) {
        int best = -1;
        for (int r = 0; r < costs.length; r++) {
            if (up[r] == 1 && (best == -1 || costs[r] < best)) {
                best = costs[r];
            }
        }
        return best;
    }

    // A change spreads 1 hop in each round. hops[r] is how many hops router r is from the change.
    // Return how many routers know of it after rounds rounds. For {0, 1, 2, 3, 4} and 2 rounds it is 3.
    public int routersInformed(int[] hops, int rounds) {
        int informed = 0;
        for (int r = 0; r < hops.length; r++) {
            if (hops[r] <= rounds) {
                informed++;
            }
        }
        return informed;
    }

    // Each router of a static network needs 1 entry for every other router, set by hand.
    // Return how many entries all routers need together. For 5 routers it is 20.
    public int entriesToSet(int routers) {
        return routers * (routers - 1);
    }
}
