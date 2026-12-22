public class Tank {
    ________ int level;
    private int capacity = 10;
    public int fill(int litres) {
        int added = litres;
        if (added < 0) {
            added = ________;
        }
        level = level + added;
        return added;
    }
    public boolean isFull() {
        return level ________ capacity;
    }
}
