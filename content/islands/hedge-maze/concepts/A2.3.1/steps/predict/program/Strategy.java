public class Strategy {
    // natPort: the public port that the router gives to a host.
    // The first host gets port 5000, the next 5001, and so on.
    public int natPort(int[] hosts, int host) {
        for (int i = 0; i < hosts.length; i++) {
            if (hosts[i] == host) {
                return 5000 + i;
            }
        }
        return -1;
    }
}
