public class Strategy {
    // countDown returns how many nodes are down. up[i] is 0 when node i is down.
    public int countDown(int[] up) {
        int total = /*<edit>*/1/*</edit>*/;
        for (int i = 0; i < up.length; i++) {
            if (up[i] == 0) {
                total++;
            }
        }
        return total;
    }
}
