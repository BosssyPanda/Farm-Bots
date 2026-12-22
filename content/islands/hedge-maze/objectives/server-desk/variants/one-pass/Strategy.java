public class Strategy {
    // The address is remembered while the loop runs, and returned at the end.
    public int lookup(int[] names, int[] addresses, int name) {
        int found = -1;
        for (int i = 0; i < names.length; i++) {
            if (names[i] == name) {
                found = addresses[i];
            }
        }
        return found;
    }

    public int leaseAddress(int[] taken) {
        int lease = -1;
        for (int a = taken.length - 1; a >= 0; a--) {
            if (taken[a] == 0) {
                lease = a;
            }
        }
        return lease;
    }

    public int serversNeeded(int requests, int capacity, int spares) {
        int servers = requests / capacity;
        if (requests % capacity != 0) {
            servers++;
        }
        return servers + spares;
    }
}
