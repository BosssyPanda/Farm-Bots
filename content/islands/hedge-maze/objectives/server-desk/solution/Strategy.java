public class Strategy {
    // names[i] is the number of a name and addresses[i] is its address.
    // Return the address of the asked name, or -1 when the name is not listed.
    // For names {7, 3, 9} and addresses {40, 41, 42}, name 3 gives 41.
    public int lookup(int[] names, int[] addresses, int name) {
        for (int i = 0; i < names.length; i++) {
            if (names[i] == name) {
                return addresses[i];
            }
        }
        return -1;
    }

    // taken[a] is 1 when address a is in use and 0 when it is free.
    // Return the lowest free address, or -1 when every address is in use. For {1, 1, 0, 1} it is 2.
    public int leaseAddress(int[] taken) {
        for (int a = 0; a < taken.length; a++) {
            if (taken[a] == 0) {
                return a;
            }
        }
        return -1;
    }

    // Each server answers at most capacity requests at once. Spares wait in case a server breaks.
    // Return the servers the requests fill, plus the spares. For 10 requests, capacity 4 and 1 spare it is 4.
    public int serversNeeded(int requests, int capacity, int spares) {
        int servers = 0;
        int left = requests;
        while (left > 0) {
            servers++;
            left = left - capacity;
        }
        return servers + spares;
    }
}
