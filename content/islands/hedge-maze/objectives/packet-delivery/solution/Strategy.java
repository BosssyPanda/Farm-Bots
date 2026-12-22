public class Strategy {
    // lost[i] is 1 when packet i is lost on its first send, else 0.
    // UDP sends each packet once. Return how many packets arrive. For {0, 1, 0} the answer is 2.
    public int udpArrived(int[] lost) {
        int arrived = 0;
        for (int i = 0; i < lost.length; i++) {
            if (lost[i] == 0) {
                arrived++;
            }
        }
        return arrived;
    }

    // TCP sends every packet once and each lost packet once more. Return the number of sends. For {0, 1, 0} it is 4.
    public int tcpSends(int[] lost) {
        int sends = 0;
        for (int i = 0; i < lost.length; i++) {
            sends++;
            if (lost[i] == 1) {
                sends++;
            }
        }
        return sends;
    }

    // HTTP uses port 80 and HTTPS, which is HTTP with encryption, uses port 443.
    public int webPort(boolean secure) {
        if (secure) {
            return 443;
        }
        return 80;
    }

    // DHCP leases the lowest address from 1 that is not in taken. For {1, 2, 4} the answer is 3.
    public int leaseAddress(int[] taken) {
        int address = 1;
        while (isTaken(taken, address)) {
            address++;
        }
        return address;
    }

    private boolean isTaken(int[] taken, int address) {
        for (int i = 0; i < taken.length; i++) {
            if (taken[i] == address) {
                return true;
            }
        }
        return false;
    }
}
