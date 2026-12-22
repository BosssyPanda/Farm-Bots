public class Strategy {
    // segmentSize: how many devices are in segment wanted.
    // segment[d] is the segment of device d.
    public int segmentSize(int[] segment, int wanted) {
        int size = ________;
        for (int d = 0; d < segment.length; d++) {
            if (segment[d] == ________) {
                ________++;
            }
        }
        return size;
    }
}
