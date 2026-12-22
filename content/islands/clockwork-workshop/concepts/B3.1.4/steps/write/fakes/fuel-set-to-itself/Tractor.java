public class Tractor {
    private String name;
    private int fuel;
    public Tractor(String name, int fuel) {
        this.name = name;
        this.fuel = fuel;
    }
    public Tractor(String name) {
        //<edit>
        this.name = name;
        this.fuel = fuel;
        //</edit>
    }
    public String describe() {
        return name + " (fuel " + fuel + ")";
    }
}
