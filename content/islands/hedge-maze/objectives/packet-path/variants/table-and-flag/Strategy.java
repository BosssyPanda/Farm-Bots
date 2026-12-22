public class Strategy {
    // The layers sit in a table, and both searches use a flag.
    public int layerOf(int device) {
        int[] layers = {1, 1, 1, 1, 2, 3, 4};
        return layers[device - 1];
    }

    public int switchPort(int[] table, int address) {
        for (int i = 0; i < table.length; i++) {
            if (table[i] == address) {
                return i;
            }
        }
        return -1;
    }

    public boolean firewallAllows(int[] blocked, int port) {
        boolean allowed = true;
        for (int i = 0; i < blocked.length; i++) {
            if (blocked[i] == port) {
                allowed = false;
            }
        }
        return allowed;
    }
}
