public class Strategy {
    // A list of marks replaces the inner loop: seen[s] is 1 when packet s arrived.
    public int packetOf(int item, int packetSize) {
        int packet = 0;
        while ((packet + 1) * packetSize <= item) {
            packet++;
        }
        return packet;
    }

    public int[] reassemble(int[] sequence, int[] payload) {
        int[] message = new int[payload.length];
        for (int place = 0; place < message.length; place++) {
            for (int i = 0; i < sequence.length; i++) {
                if (sequence[i] == place) {
                    message[place] = payload[i];
                }
            }
        }
        return message;
    }

    public int firstMissing(int[] sequence, int total) {
        int[] seen = new int[total];
        for (int i = 0; i < sequence.length; i++) {
            seen[sequence[i]] = 1;
        }
        for (int want = 0; want < total; want++) {
            if (seen[want] == 0) {
                return want;
            }
        }
        return -1;
    }
}
