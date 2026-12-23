public class Strategy {
    // 1 is a PAN (up to 10 metres), 2 is a LAN (up to 1000 metres) and 3 is a WAN (farther).
    // Return the kind of a link that is this many metres long. 10 gives 1 and 1000 gives 2.
    public int networkKind(int metres) {
        if (metres <= 10) {
            return 1;
        }
        if (metres <= 1000) {
            return 2;
        }
        return 3;
    }

    // A VPN is a private network built over a public one with encryption. It needs both.
    // Return true when the data is encrypted and the link runs over a public network.
    public boolean isVpn(boolean encrypted, boolean overPublic) {
        return encrypted && overPublic;
    }

    // A network is as wide as its longest link.
    // Return the kind of the longest link. For {4, 600, 700} the answer is 2.
    public int farthestKind(int[] links) {
        int longest = 0;
        for (int i = 0; i < links.length - 1; i++) {
            if (links[i] > longest) {
                longest = links[i];
            }
        }
        return networkKind(longest);
    }
}
