public class Strategy {
    // Both counts use the number of lost packets, and DHCP tries each address in turn.
    private int lostCount(int[] lost) {
        int total = 0;
        for (int i = 0; i < lost.length; i++) {
            total = total + lost[i];
        }
        return total;
    }

    public int udpArrived(int[] lost) {
        return lost.length - lostCount(lost);
    }

    public int tcpSends(int[] lost) {
        return lost.length + lostCount(lost);
    }

    public int webPort(boolean secure) {
        int port = 80;
        if (secure) {
            port = 443;
        }
        return port;
    }

    public int leaseAddress(int[] taken) {
        for (int address = 1; address <= taken.length; address++) {
            boolean free = true;
            for (int i = 0; i < taken.length; i++) {
                if (taken[i] == address) {
                    free = false;
                }
            }
            if (free) {
                return address;
            }
        }
        return taken.length + 1;
    }
}
