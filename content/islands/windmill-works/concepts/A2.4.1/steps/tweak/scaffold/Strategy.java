public class Strategy {
    // countOpen returns how many packets pass a firewall that blocks 1 port.
    // ports[i] is the port of packet i. Packet 0 is the first one.
    public int countOpen(int[] ports, int blocked) {
        int passed = 0;
        for (int i = /*<edit>*/1/*</edit>*/; i < ports.length; i++) {
            if (ports[i] != blocked) {
                passed++;
            }
        }
        return passed;
    }
}
