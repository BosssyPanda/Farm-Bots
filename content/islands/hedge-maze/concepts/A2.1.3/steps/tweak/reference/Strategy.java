public class Strategy {
    // switchPort returns the port of an address, or -1 when the table does not hold it.
    public int switchPort(int[] table, int address) {
        int port = /*<edit>*/-1/*</edit>*/;
        for (int i = 0; i < table.length; i++) {
            if (table[i] == address) {
                port = i;
            }
        }
        return port;
    }
}
