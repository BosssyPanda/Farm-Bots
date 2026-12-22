public class Strategy {
    // The transport layer cuts a message of bytes bytes into segments of at most size bytes.
    // Return how many segments that makes. The last one may be shorter. For 250 and 100 the answer is 3.
    public int segments(int bytes, int size) {
        int count = bytes / size;
        if (bytes % size > 0) {
            count++;
        }
        return count;
    }

    // Each of the 4 layers adds a header on the way down. headers holds their sizes.
    // Return the size on the wire. For payload 100 and {5, 4, 3, 2} the answer is 114.
    public int wireBytes(int payload, int[] headers) {
        int total = payload;
        for (int layer = 0; layer < headers.length; layer++) {
            total = total + headers[layer];
        }
        return total;
    }

    // arrived lists the segment numbers that have arrived, in any order. Numbers start at 0.
    // Return the lowest number that has not arrived. For {2, 0} the answer is 1.
    public int nextExpected(int[] arrived) {
        int next = 0;
        while (has(arrived, next)) {
            next++;
        }
        return next;
    }

    private boolean has(int[] arrived, int number) {
        for (int i = 0; i < arrived.length; i++) {
            if (arrived[i] == number) {
                return true;
            }
        }
        return false;
    }
}
