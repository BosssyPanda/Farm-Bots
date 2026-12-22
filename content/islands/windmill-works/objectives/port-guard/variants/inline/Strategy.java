public class Strategy {
    // A firewall checks the port of each packet that arrives. ports[i] is the port of packet i.
    // A blacklist names the ports to block. Every other packet passes.
    // Return how many packets pass. Blocked {3, 7} and ports {5, 3, 8, 7} give 2.
    public int passBlacklist(int[] blocked, int[] ports) {
        int passed = 0;
        for (int i = 0; i < ports.length; i++) {
            boolean found = false;
            for (int j = 0; j < blocked.length; j++) {
                if (blocked[j] == ports[i]) {
                    found = true;
                }
            }
            if (!found) {
                passed++;
            }
        }
        return passed;
    }

    // A whitelist names the only ports to allow. Every other packet is stopped.
    // Return how many packets pass. Allowed {5, 8, 3} and ports {5, 3, 8, 7} give 3.
    public int passWhitelist(int[] allowed, int[] ports) {
        return ports.length - passBlacklist(allowed, ports);
    }

    // attacks[i] is the port of attack packet i. Return how many of them a blacklist does not stop.
    // Blocked {3, 7} and attacks {3, 9, 4, 7} give 2: the new ports 9 and 4 slip through.
    public int slipThrough(int[] blocked, int[] attacks) {
        int slips = 0;
        for (int i = 0; i < attacks.length; i++) {
            int hits = 0;
            for (int j = 0; j < blocked.length; j++) {
                if (blocked[j] == attacks[i]) {
                    hits++;
                }
            }
            if (hits == 0) {
                slips++;
            }
        }
        return slips;
    }
}
