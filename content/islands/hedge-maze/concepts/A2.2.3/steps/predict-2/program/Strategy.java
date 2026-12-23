public class Strategy {
    public int refused(int requests, int machines, int limit, boolean peerToPeer) {
        int load = requests;
        if (peerToPeer) {
            load = requests / machines;
        }
        if (load > limit) {
            return load - limit;
        }
        return 0;
    }
}
