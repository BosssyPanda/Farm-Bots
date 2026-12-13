// Build a Press: a machine that runs hot. Override output and name.
public class Press extends Machine {
    public Press(int power) {
        super(power);
    }

    @Override
    public int output(int hours) {
        return super.output(hours) + 10 * hours;
    }

    @Override
    public String name() {
        return "Press";
    }
}
