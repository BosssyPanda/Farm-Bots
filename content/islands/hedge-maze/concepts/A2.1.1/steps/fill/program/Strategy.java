public class Strategy {
    // A PAN reaches up to 10 metres and a LAN up to 1000 metres. A WAN reaches farther.
    // networkKind returns 1 for a PAN, 2 for a LAN and 3 for a WAN.
    public int networkKind(int metres) {
        if (metres <= ________) {
            return 1;
        }
        if (metres <= ________) {
            return 2;
        }
        return ________;
    }
}
