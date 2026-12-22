public class Strategy {
    // broadcastReach: a broadcast goes to every device in the sender's segment, except the sender.
    public int broadcastReach(int[] segment, int sender) {
        int reached = 0;
        for (int d = 0; d < segment.length; d++) {
            //<edit>
            if (d != sender && segment[d] == segment[sender]) {
                reached++;
            }
            //</edit>
        }
        return reached;
    }
}
