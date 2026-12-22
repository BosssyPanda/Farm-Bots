public class Strategy {
    // Layers: 1 network interface, 2 internet, 3 transport, 4 application.
    // Devices 1 to 4 work on layer 1. Device 5 is the router and 6 is the hardware firewall.
    // Device 7 is the gateway. It works on the application layer.
    public int layerOf(int device) {
        if (device <= ________) {
            return 1;
        }
        if (device == 5) {
            return ________;
        }
        if (device == 6) {
            return 3;
        }
        return ________;
    }
}
