// Build the Tank class. Keep the water level and the capacity in two private variables,
// so that no other code can break the rule: the level is never below 0 and never above the capacity.
public class Tank {
    private int level;
    private int capacity;

    // An empty tank that holds up to capacity litres. Example: new Tank(20) is empty with capacity 20.
    public Tank(int capacity) {
        this.capacity = capacity;
    }

    // Add water, but never past the capacity. A negative amount adds nothing.
    // Return the litres really added. Example: in an empty tank of 20, fill(25) returns 20.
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

    // Take water out, but never below 0. A negative amount removes nothing.
    // Return the litres really removed. Example: with 6 litres in the tank, drain(10) returns 6.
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

    // The litres in the tank now.
    public int getLevel() {
        return level;
    }

    // The most the tank can hold.
    public int getCapacity() {
        return capacity;
    }

    // True when the level equals the capacity.
    public boolean isFull() {
        return level == capacity;
    }
}
