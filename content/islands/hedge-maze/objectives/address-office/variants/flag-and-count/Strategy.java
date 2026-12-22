public class Strategy {
    // Each rule sets a flag, and the flag is returned at the end.
    public boolean isPrivate(int first, int second) {
        boolean inside = false;
        if (first == 10) {
            inside = true;
        }
        if (first == 172 && second >= 16 && second <= 31) {
            inside = true;
        }
        if (first == 192 && second == 168) {
            inside = true;
        }
        return inside;
    }

    public int addressCount(int bits) {
        int count = 1;
        for (int b = 0; b < bits; b++) {
            count = count + count;
        }
        return count;
    }

    public int natPort(int[] hosts, int host) {
        int port = -1;
        for (int i = 0; i < hosts.length; i++) {
            if (hosts[i] == host) {
                port = 5000 + i;
            }
        }
        return port;
    }
}
