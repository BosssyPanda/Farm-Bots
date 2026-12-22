public class Strategy {
    // A long holds bigger whole numbers than an int does: an int stops at about 2 billion.
    public long halvings(int n) {
        int items = n;
        long turns = 0;
        while (items > 0) {
            turns = turns + 1;
            items = items / /*<edit>*/2/*</edit>*/;
        }
        return turns;
    }
}
