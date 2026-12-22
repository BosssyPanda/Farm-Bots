public class Strategy {
    // Devices: 1 modem, 2 network interface card, 3 switch, 4 wireless access point, 5 router,
    // 6 hardware firewall, 7 gateway. Layers: 1 network interface, 2 internet, 3 transport, 4 application.
    // Return the layer the device works on. Devices 1 to 4 give 1, the router gives 2.
    public int layerOf(int device) {
        return 0;
    }

    // table[i] is the address of the device on port i. Ports count from 0.
    // Return the port with this address, or -1 when it is not in the table. For {12, 40, 7} and 7 the answer is 2.
    public int switchPort(int[] table, int address) {
        return 0;
    }

    // blocked lists the ports the firewall refuses. Return false for a port on the list, true for any other.
    public boolean firewallAllows(int[] blocked, int port) {
        return false;
    }
}
