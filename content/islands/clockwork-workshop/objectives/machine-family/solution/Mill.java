// Build a Mill: a machine with sails. Keep the sails. Override output and name.
public class Mill extends Machine {
    private int sails;

    public Mill(int power, int sails) {
        super(power);
        this.sails = sails;
    }

    @Override
    public int output(int hours) {
        return super.output(hours) * sails;
    }

    @Override
    public String name() {
        return "Mill";
    }
}
