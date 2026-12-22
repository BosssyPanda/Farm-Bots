public class Tank {
    private int level = 8;
    public int drain(int litres) {
        int removed = litres;
        if (removed < 0) {
            removed = 0;
        }
        //<edit>
        if (removed < level) {
            removed = level;
        }
        //</edit>
        level = level - removed;
        return removed;
    }
    public int getLevel() {
        return level;
    }
}
