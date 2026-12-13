// Build a Drill: override work and label, and keep the overload below that takes a speed.
public class Drill extends Tool {
    public int work(int minutes, int speed) {
        return 0;
    }
}
