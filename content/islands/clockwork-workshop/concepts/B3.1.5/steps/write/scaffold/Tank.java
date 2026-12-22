public class Tank {
    private int level = 8;
    public int drain(int litres) {
        int removed = litres;
        if (removed < 0) {
            removed = 0;
        }
        //<edit>
        // Write the if block: a request over the level removes only the level.
        //</edit>
        level = level - removed;
        return removed;
    }
    public int getLevel() {
        return level;
    }
}
