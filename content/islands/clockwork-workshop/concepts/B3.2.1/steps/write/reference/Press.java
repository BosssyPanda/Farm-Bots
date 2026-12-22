public class Press extends Machine {
    public Press(int power) {
        super(power);
    }
    @Override
    public int output(int hours) {
        //<edit>
        return super.output(hours) + 10 * hours;
        //</edit>
    }
}
