public class Strategy {
    // serversNeeded plans a group of web servers.
    // Each server answers at most capacity requests. Spares wait for a failure.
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
