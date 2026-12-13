// Build the Tank class. Keep the water level and the capacity in two private variables,
// so that no other code can break the rule: the level is never below 0 and never above the capacity.
public class Tank {
    // An empty tank that holds up to capacity litres. Example: new Tank(20) is empty with capacity 20.
    public Tank(int capacity) {
    }

    // Add water, but never past the capacity. A negative amount adds nothing.
    // Return the litres really added. Example: in an empty tank of 20, fill(25) returns 20.
    public int fill(int litres) {
        return 0;
    }

    // Take water out, but never below 0. A negative amount removes nothing.
    // Return the litres really removed. Example: with 6 litres in the tank, drain(10) returns 6.
    public int drain(int litres) {
        return 0;
    }

    // The litres in the tank now.
    public int getLevel() {
        return 0;
    }

    // The most the tank can hold.
    public int getCapacity() {
        return 0;
    }

    // True when the level equals the capacity.
    public boolean isFull() {
        return false;
    }
}
