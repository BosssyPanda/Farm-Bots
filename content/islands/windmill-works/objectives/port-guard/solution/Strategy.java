public class Strategy {
    // A firewall checks the port of each packet that arrives. ports[i] is the port of packet i.
    // A blacklist names the ports to block. Every other packet passes.
    // Return how many packets pass. Blocked {3, 7} and ports {5, 3, 8, 7} give 2.
    public int passBlacklist(int[] blocked, int[] ports) {
        int passed = 0;
        for (int i = 0; i < ports.length; i++) {
            if (!listed(blocked, ports[i])) {
                passed++;
            }
        }
        return passed;
    }

    // A whitelist names the only ports to allow. Every other packet is stopped.
    // Return how many packets pass. Allowed {5, 8, 3} and ports {5, 3, 8, 7} give 3.
    public int passWhitelist(int[] allowed, int[] ports) {
        int passed = 0;
        for (int i = 0; i < ports.length; i++) {
            if (listed(allowed, ports[i])) {
                passed++;
            }
        }
        return passed;
    }

    // attacks[i] is the port of attack packet i. Return how many of them a blacklist does not stop.
    // Blocked {3, 7} and attacks {3, 9, 4, 7} give 2: the new ports 9 and 4 slip through.
    public int slipThrough(int[] blocked, int[] attacks) {
        return passBlacklist(blocked, attacks);
    }

    // listed returns true when port is in list.
    public boolean listed(int[] list, int port) {
        for (int i = 0; i < list.length; i++) {
            if (list[i] == port) {
                return true;
            }
        }
        return false;
    }
}
