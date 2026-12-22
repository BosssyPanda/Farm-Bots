public class Press extends Machine {
    public Press(int power) {
        super(power);
    }
    @Override
    public int output(int hours) {
        //<edit>
        return 10 * hours + super.output(hours);
        //</edit>
    }
}
