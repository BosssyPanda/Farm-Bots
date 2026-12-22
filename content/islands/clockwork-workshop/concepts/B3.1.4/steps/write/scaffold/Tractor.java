public class Tractor {
    private String name;
    private int fuel;
    public Tractor(String name, int fuel) {
        this.name = name;
        this.fuel = fuel;
    }
    public Tractor(String name) {
        //<edit>
        // Write 2 lines: keep the name, then set the fuel.
        //</edit>
    }
    public String describe() {
        return name + " (fuel " + fuel + ")";
    }
}
