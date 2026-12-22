public class Tractor {
    private String name;
    private int fuel;
    // An argument is a value inside the brackets of new. Java runs the constructor with a matching parameter for each argument.
    public Tractor(String name, int fuel) {
        this.name = name;
        this.fuel = fuel;
    }
    public Tractor(String name) {
        this.name = name;
        this.fuel = 10;
    }
    public int fuel() {
        return fuel;
    }
}
