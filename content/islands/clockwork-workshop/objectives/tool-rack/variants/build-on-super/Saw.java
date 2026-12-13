// Build a Saw: a tool that cuts a whole plank in 3 minutes. Override work and label.
public class Saw extends Tool {
    @Override
    public int work(int minutes) {
        return super.work(minutes) / 3;
    }

    @Override
    public String label() {
        return "saw";
    }
}
