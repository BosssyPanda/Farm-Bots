// Build a Hammer: a tool that does double the work. Override work and label.
public class Hammer extends Tool {
    @Override
    public int work(int minutes) {
        return super.work(minutes) * 2;
    }

    @Override
    public String label() {
        return "hammer";
    }
}
