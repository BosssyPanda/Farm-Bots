public class Press extends Machine {
    public Press(int power) {
        super(power);
    }
    @Override
    public int output(int hours) {
        return power * hours + hours;
    }
}
