public class Tractor {
    private String name;
    private int fuel;
    private int tilesDriven;

    public Tractor(String name, int fuel) {
        this.name = name;
        this.fuel = fuel;
        this.tilesDriven = 0;
    }

    public Tractor(String name) {
        this.name = name;
        this.fuel = 10;
        this.tilesDriven = 0;
    }

    public int drive(int tiles) {
        int driven = tiles;
        if (driven > fuel) {
            driven = fuel;
        }
        if (driven < 0) {
            driven = 0;
        }
        fuel = fuel - driven;
        tilesDriven = tilesDriven + driven;
        return driven;
    }

    public int fuel() {
        return fuel;
    }

    public int tilesDriven() {
        return tilesDriven;
    }

    public String describe() {
        return name + " (fuel " + fuel + ")";
    }
}
