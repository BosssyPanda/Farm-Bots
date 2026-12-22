public class Strategy {
    // payloadAt rebuilds the message from packets that arrived out of order.
    // sequence[i] is the place of packet i in the message. payload[i] is its data.
    public int payloadAt(int[] sequence, int[] payload, int place) {
        int[] message = new int[sequence.length];
        for (int i = 0; i < sequence.length; i++) {
            message[________[i]] = ________[i];
        }
        return message[________];
    }
}
