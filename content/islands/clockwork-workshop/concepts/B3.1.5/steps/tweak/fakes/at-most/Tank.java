public class Tank {
    private int level;
    private int capacity;
    public Tank(int capacity) {
        this.capacity = capacity;
    }
    public int fill(int litres) {
        int added = litres;
        int room = capacity - level;
        if (added /*<edit>*/<=/*</edit>*/ room) {
            added = room;
        }
        level = level + added;
        return added;
    }
    public boolean isFull() {
        return level == capacity;
    }
}
