public class Strategy {
    // lost[i] is 1 when packet i is lost on its first send, else 0.
    // UDP sends each packet once. Return how many packets arrive. For {0, 1, 0} the answer is 2.
    public int udpArrived(int[] lost) {
        return 0;
    }

    // TCP sends every packet once and each lost packet once more. Return the number of sends. For {0, 1, 0} it is 4.
    public int tcpSends(int[] lost) {
        return 0;
    }

    // HTTP uses port 80 and HTTPS, which is HTTP with encryption, uses port 443.
    public int webPort(boolean secure) {
        return 0;
    }

    // DHCP leases the lowest address from 1 that is not in taken. For {1, 2, 4} the answer is 3.
    public int leaseAddress(int[] taken) {
        return 0;
    }
}
