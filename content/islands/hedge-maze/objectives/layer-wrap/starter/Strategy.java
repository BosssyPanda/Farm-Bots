public class Strategy {
    // The transport layer cuts a message of bytes bytes into segments of at most size bytes.
    // Return how many segments that makes. The last one may be shorter. For 250 and 100 the answer is 3.
    public int segments(int bytes, int size) {
        return 0;
    }

    // Each of the 4 layers adds a header on the way down. headers holds their sizes.
    // Return the size on the wire. For payload 100 and {5, 4, 3, 2} the answer is 114.
    public int wireBytes(int payload, int[] headers) {
        return 0;
    }

    // arrived lists the segment numbers that have arrived, in any order. Numbers start at 0.
    // Return the lowest number that has not arrived. For {2, 0} the answer is 1.
    public int nextExpected(int[] arrived) {
        return 0;
    }
}
