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

    // countPassed counts the packets that a blacklist lets in.
    public int countPassed(int[] blocked, int[] ports) {
        int passed = 0;
        for (int i = 0; i < ports.length; i++) {
            if (!listed(blocked, ports[i])) {
                passed++;
            }
        }
        return passed;
    }
}
