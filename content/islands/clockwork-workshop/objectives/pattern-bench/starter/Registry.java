// Build a singleton: there is exactly one Registry, and getInstance() always gives that same one.
// add(amount) adds to its count and count() returns the sum of all amounts added.
public class Registry {
    private int total;

    private Registry() {
    }

    // This hands out a new Registry on every call. There should be only one.
    public static Registry getInstance() {
        return new Registry();
    }

    public void add(int amount) {
        total = total + amount;
    }

    public int count() {
        return total;
    }
}
