public class Strategy {
    // table[i] is the address of the device on port i. Ports count from 0.
    // A switch sends a frame only to the port whose address matches.
    public int switchPort(int[] table, int address) {
        int port = -1;
        for (int i = 0; i < table.length; i++) {
            if (table[i] == address) {
                port = i;
            }
        }
        return port;
    }

    // An address that is in the table is known.
    public boolean isKnown(int[] table, int address) {
        return switchPort(table, address) >= 0;
    }
}
