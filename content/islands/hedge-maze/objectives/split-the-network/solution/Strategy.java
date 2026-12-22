public class Strategy {
    // The addresses are cut into blocks of blockSize addresses. Return the number of the block of address.
    // With blockSize 64, address 130 is in block 2.
    public int subnetOf(int address, int blockSize) {
        return address / blockSize;
    }

    // segment[d] is the segment of device d. A broadcast goes to every device in the sender's segment.
    // Return how many other devices receive it. For {0, 1, 0, 1, 1, 0} and sender 2 it is 2.
    public int broadcastReach(int[] segment, int sender) {
        int reached = 0;
        for (int d = 0; d < segment.length; d++) {
            if (d != sender && segment[d] == segment[sender]) {
                reached++;
            }
        }
        return reached;
    }

    // Return how many devices are in the segment named wanted. For {0, 1, 0, 1, 1, 0} and wanted 1 it is 3.
    public int segmentSize(int[] segment, int wanted) {
        int size = 0;
        for (int d = 0; d < segment.length; d++) {
            if (segment[d] == wanted) {
                size++;
            }
        }
        return size;
    }
}
