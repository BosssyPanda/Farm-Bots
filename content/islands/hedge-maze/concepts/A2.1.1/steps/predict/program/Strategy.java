public class Strategy {
    // networkKind: 1 is a PAN (up to 10 metres), 2 is a LAN (up to 1000), 3 is a WAN.
    public int networkKind(int metres) {
        if (metres <= 10) {
            return 1;
        }
        if (metres <= 1000) {
            return 2;
        }
        return 3;
    }

    // A network is as wide as its longest link.
    public int farthestKind(int[] links) {
        int longest = 0;
        for (int i = 0; i < links.length; i++) {
            if (links[i] > longest) {
                longest = links[i];
            }
        }
        return networkKind(longest);
    }
}
