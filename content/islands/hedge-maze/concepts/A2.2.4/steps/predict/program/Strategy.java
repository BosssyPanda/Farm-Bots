public class Strategy {
    // broadcastReach: how many devices receive a broadcast from sender.
    // segment[d] is the segment of device d. A broadcast stays inside 1 segment.
    public int broadcastReach(int[] segment, int sender) {
        int reached = 0;
        for (int d = 0; d < segment.length; d++) {
            if (d != sender && segment[d] == segment[sender]) {
                reached++;
            }
        }
        return reached;
    }
}
