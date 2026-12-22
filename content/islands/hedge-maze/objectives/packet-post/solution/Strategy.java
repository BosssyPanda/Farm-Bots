public class Strategy {
    // The items of a message are numbered from 0 and cut into packets of packetSize items.
    // Return the number of the packet that holds item. With packetSize 4, item 9 is in packet 2.
    public int packetOf(int item, int packetSize) {
        return item / packetSize;
    }

    // sequence[i] is the sequence number of the packet that arrived i-th. payload[i] is its data.
    // Return the message: place s holds the data of the packet with sequence number s.
    // For {2, 0, 3, 1} and {30, 10, 40, 20} the message is {10, 20, 30, 40}.
    public int[] reassemble(int[] sequence, int[] payload) {
        int[] message = new int[sequence.length];
        for (int i = 0; i < sequence.length; i++) {
            message[sequence[i]] = payload[i];
        }
        return message;
    }

    // sequence lists the sequence numbers that arrived. total packets were sent, numbered from 0.
    // Return the lowest number that did not arrive, or -1. For {2, 0, 3} and total 4 it is 1.
    public int firstMissing(int[] sequence, int total) {
        for (int want = 0; want < total; want++) {
            boolean arrived = false;
            for (int i = 0; i < sequence.length; i++) {
                if (sequence[i] == want) {
                    arrived = true;
                }
            }
            if (!arrived) {
                return want;
            }
        }
        return -1;
    }
}
