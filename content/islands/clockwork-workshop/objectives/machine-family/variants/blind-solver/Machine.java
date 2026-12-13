// Given. You do not change this file.
public class Machine {
    protected int power;

    public Machine(int power) {
        this.power = power;
    }

    // What this machine makes in the given hours.
    public int output(int hours) {
        return power * hours;
    }

    public String name() {
        return "Machine";
    }
}
