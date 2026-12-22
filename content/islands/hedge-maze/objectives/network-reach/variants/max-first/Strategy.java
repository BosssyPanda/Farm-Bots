public class Strategy {
    // The kinds are found with one chain of tests, and the longest link with Math.max.
    public int networkKind(int metres) {
        int kind = 3;
        if (metres <= 1000) {
            kind = 2;
        }
        if (metres <= 10) {
            kind = 1;
        }
        return kind;
    }

    public boolean isVpn(boolean encrypted, boolean overPublic) {
        if (encrypted) {
            return overPublic;
        }
        return false;
    }

    public int farthestKind(int[] links) {
        int longest = links[0];
        for (int i = 1; i < links.length; i++) {
            longest = Math.max(longest, links[i]);
        }
        return networkKind(longest);
    }
}
