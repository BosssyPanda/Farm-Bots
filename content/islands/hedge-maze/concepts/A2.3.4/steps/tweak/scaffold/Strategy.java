public class Strategy {
    // routersInformed: a change spreads 1 hop in each round. hops[r] is how far router r is from it.
    // The more rounds have passed, the more routers know. This is convergence.
    public int routersInformed(int[] hops, int rounds) {
        int informed = /*<edit>*/1/*</edit>*/;
        for (int r = 0; r < hops.length; r++) {
            if (hops[r] <= rounds) {
                informed++;
            }
        }
        return informed;
    }
}
