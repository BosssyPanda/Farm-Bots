public class Strategy {
    // up[i] is 1 when node i works. Only a working node handles requests.
    public int requestsHandled(int[] up, int perNode) {
        int nodes = ________;
        for (int i = 0; i < up.length; i++) {
            if (up[i] == ________) {
                nodes++;
            }
        }
        return nodes * ________;
    }
}
