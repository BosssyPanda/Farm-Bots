public class Strategy {
    // The transport layer cuts a message into segments of at most size bytes.
    // Bytes left over need 1 more segment. For 21 bytes and size 10 the answer is 3.
    public int segments(int bytes, int size) {
        int count = bytes / ________;
        if (bytes % size > ________) {
            count = count + ________;
        }
        return count;
    }
}
