public class Strategy {
    public int switchPort(int[] table, int address) {
        int port = -1;
        for (int i = 0; i < table.length; i++) {
            if (table[i] == address) {
                port = i;
            }
        }
        return port;
    }

    // portsUsed returns how many ports get the frame: 1 for a known address, else all of them.
    public int portsUsed(int[] table, int address) {
        int used = 0;
        //<edit>
        // Set used: 1 when the address is in the table, else the number of ports.
        //</edit>
        return used;
    }
}
