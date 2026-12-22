public class Machine {
    protected int power;
    public Machine(int power) {
        this.power = power;
    }
    public int output(int hours) {
        return power * hours;
    }
}
