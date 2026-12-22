public class Strategy {
    // costs[r] is the cost of route r and up[r] is 1 when it works. A static router always uses route fixed.
    // Return the cost of that route, or -1 when it is down. For {7, 4, 9, 6}, {1, 0, 1, 1} and fixed 1 it is -1.
    public int staticCost(int[] costs, int fixed, int[] up) {
        return 0;
    }

    // A dynamic router uses the cheapest route that works. Return its cost, or -1 when no route works.
    // For {7, 4, 9, 6} and {1, 0, 1, 1} it is 6.
    public int dynamicCost(int[] costs, int[] up) {
        return 0;
    }

    // A change spreads 1 hop in each round. hops[r] is how many hops router r is from the change.
    // Return how many routers know of it after rounds rounds. For {0, 1, 2, 3, 4} and 2 rounds it is 3.
    public int routersInformed(int[] hops, int rounds) {
        return 0;
    }

    // Each router of a static network needs 1 entry for every other router, set by hand.
    // Return how many entries all routers need together. For 5 routers it is 20.
    public int entriesToSet(int routers) {
        return 0;
    }
}
