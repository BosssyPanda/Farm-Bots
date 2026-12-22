public class Strategy {
    // One helper counts the working nodes, and every method reuses it.
    private int working(int[] up) {
        int total = 0;
        for (int i = 0; i < up.length; i++) {
            total = total + up[i];
        }
        return total;
    }

    public boolean centralWorks(int[] up) {
        return up[0] != 0;
    }

    public boolean distributedWorks(int[] up) {
        return working(up) > 0;
    }

    public int requestsHandled(int[] up, int perNode) {
        return working(up) * perNode;
    }
}
