public class Press extends Machine {
    public Press(int power) {
        super(power); // super(power): pass power up to the superclass constructor.
    }
    @Override
    public int output(int hours) {
        return super.output(hours) + hours;
    }
}
