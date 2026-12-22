public class Strategy {
    // listed returns true when port is in list.
    public boolean listed(int[] list, int port) {
        for (int i = 0; i < list.length; i++) {
            if (list[i] == port) {
                return true;
            }
        }
        return false;
    }

    // countAllowed counts the packets that a whitelist lets in.
    public int countAllowed(int[] allowed, int[] ports) {
        int passed = 0;
        for (int i = 0; i < ________; i++) {
            if (________(allowed, ports[i])) {
                passed++;
            }
        }
        return ________;
    }
}
