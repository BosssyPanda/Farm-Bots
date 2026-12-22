public class Machine {
    protected int power; // protected: subclasses (and classes in the same folder) may use power.
    public Machine(int power) {
        this.power = power;
    }
    public int output(int hours) {
        return power * hours;
    }
}
