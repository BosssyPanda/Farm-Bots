public class Tank {
    private int level;
    private int capacity;

    public Tank(int capacity) {
        this.capacity = capacity;
        this.level = 0;
    }

    public int fill(int litres) {
        int added = litres;
        if (added < 0) {
            added = 0;
        }
        int room = capacity - level;
        if (added > room) {
            added = room;
        }
        level = level + added;
        return added;
    }

    public int drain(int litres) {
        int removed = litres;
        if (removed < 0) {
            removed = 0;
        }
        if (removed > level) {
            removed = level;
        }
        level = level - removed;
        return removed;
    }

    public int getLevel() {
        return level;
    }

    public int getCapacity() {
        return capacity;
    }

    public boolean isFull() {
        return level == capacity;
    }
}
