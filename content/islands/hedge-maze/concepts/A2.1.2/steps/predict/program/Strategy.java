public class Strategy {
    // up[i] is 1 when node i works and 0 when it is down.
    public int nodesUp(int[] up) {
        int total = 0;
        for (int i = 0; i < up.length; i++) {
            total = total + up[i];
        }
        return total;
    }

    // Each working node handles perNode requests a second.
    public int requestsHandled(int[] up, int perNode) {
        return nodesUp(up) * perNode;
    }
}
