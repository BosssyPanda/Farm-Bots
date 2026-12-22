public class Strategy {
    // broadcastReach: a broadcast goes to every device in the sender's segment, except the sender.
    public int broadcastReach(int[] segment, int sender) {
        int reached = 0;
        for (int d = 0; d < segment.length; d++) {
            //<edit>
            if (segment[d] == segment[sender] && d != sender) {
                reached++;
            }
            //</edit>
        }
        return reached;
    }
}
