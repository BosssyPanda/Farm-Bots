public class Strategy {
    // spare returns the units that are left after every app took what it asked for.
    // Every request fits in free, so the OS grants them all.
    public int spare(int[] wants, int free) {
        int left = /*<edit>*/free/*</edit>*/;
        for (int i = 0; i < wants.length; i++) {
            left = left - wants[i];
        }
        return left;
    }
}
