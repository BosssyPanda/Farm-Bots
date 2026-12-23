public class Strategy {
    public int segmentTraffic(int[] segment, int[] sent, int wanted) {
        int total = 0;
        for (int d = 0; d < segment.length; d++) {
            if (segment[d] == wanted) {
                total = total + sent[d];
            }
        }
        return total;
    }
}
