public class Strategy {
    public int networkKind(int metres) {
        if (metres <= 10) {
            return 1;
        }
        if (metres <= 1000) {
            return 2;
        }
        return 3;
    }

    // Return the kind of the longest link. A network is as wide as its longest link.
    public int farthestKind(int[] links) {
        int longest = 0;
        for (int i = 0; i < links.length; i++) {
            //<edit>
        // If links[i] is longer than longest, make it the new longest.
        //</edit>
        }
        return networkKind(longest);
    }
}
