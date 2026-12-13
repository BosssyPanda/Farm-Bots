// Build a Drill: override work and label, and keep the overload below that takes a speed.
public class Drill extends Tool {
    @Override
    public int work(int minutes) {
        return super.work(minutes) * 4;
    }

    public int work(int minutes, int speed) {
        return minutes * speed;
    }

    @Override
    public String label() {
        return "drill";
    }
}
