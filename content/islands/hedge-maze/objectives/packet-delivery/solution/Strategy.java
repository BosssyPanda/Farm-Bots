public class Strategy {
    // lost[i] is 1 when packet i is lost on its first send, else 0.
    // UDP sends each packet once. Return how many packets arrive. For {0, 1, 0} the answer is 2.
    public int udpArrived(int[] lost) {
        int arrived = 0;
        for (int i = 0; i < lost.length; i++) {
            // Write the if block (2 lines): when packet i is not lost, add 1 to arrived.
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
            // Write 1 line: add 1 send for the packet, plus lost[i] for the send again.
            sends = sends + 1 + lost[i];
        }
        return sends;
    }

    // HTTP uses port 80 and HTTPS, which is HTTP with encryption, uses port 443.
    public int webPort(boolean secure) {
        // Write 4 lines: the plain port in a variable, an if that sets the secure port, then return the variable.
        // They take the place of return 0;
        int port = 80;
        if (secure) {
            port = 443;
        }
        return port;
    }

    // DHCP leases the lowest address from 1 that is not in taken. For {1, 2, 4} the answer is 3.
    public int leaseAddress(int[] taken) {
        // Write 4 lines: address starts at 1, a while loop adds 1 while isTaken says the address is taken,
        // then return address. isTaken is written for you below. They take the place of return 0;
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
