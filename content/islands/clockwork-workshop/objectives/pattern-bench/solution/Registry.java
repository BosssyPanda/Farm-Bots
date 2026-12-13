// Build a singleton: there is exactly one Registry, and getInstance() always gives that same one.
// add(amount) adds to its count and count() returns the sum of all amounts added.
public class Registry {
    private static Registry instance;
    private int total;

    private Registry() {
    }

    public static Registry getInstance() {
        if (instance == null) {
            instance = new Registry();
        }
        return instance;
    }

    public void add(int amount) {
        total = total + amount;
    }

    public int count() {
        return total;
    }
}
