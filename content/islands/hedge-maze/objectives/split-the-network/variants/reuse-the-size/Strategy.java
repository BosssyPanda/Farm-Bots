public class Strategy {
    // The block is found by dividing, and the broadcast reuses the size of the sender's segment.
    public int subnetOf(int address, int blockSize) {
        int block = 0;
        while ((block + 1) * blockSize <= address) {
            block++;
        }
        return block;
    }

    public int broadcastReach(int[] segment, int sender) {
        return segmentSize(segment, segment[sender]) - 1;
    }

    public int segmentSize(int[] segment, int wanted) {
        int size = 0;
        for (int d = 0; d < segment.length; d++) {
            if (segment[d] == wanted) {
                size = size + 1;
            }
        }
        return size;
    }
}
