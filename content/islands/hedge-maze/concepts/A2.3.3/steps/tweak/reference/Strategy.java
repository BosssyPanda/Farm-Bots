public class Strategy {
    // firstMissing: the lowest sequence number that did not arrive, or -1 when all did.
    // The destination asks the sender to send that packet again.
    public int firstMissing(int[] sequence, int total) {
        for (int want = 0; want < total; want++) {
            boolean arrived = /*<edit>*/false/*</edit>*/;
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
