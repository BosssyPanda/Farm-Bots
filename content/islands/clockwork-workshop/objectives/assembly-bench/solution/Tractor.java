// Build the Tractor class: it has a name, some fuel and a count of tiles driven, kept in three private variables.
// A new tractor has driven 0 tiles. Write both constructors, then the methods.
public class Tractor {
    private String name;
    private int fuel;
    private int tilesDriven;

    // Keep the name and the fuel. Example: new Tractor("Red", 7) has name "Red" and fuel 7.
    public Tractor(String name, int fuel) {
        this.name = name;
        this.fuel = fuel;
    }

    // A tractor built with only a name starts with 10 fuel. Example: new Tractor("Dot") has fuel 10.
    public Tractor(String name) {
        this.name = name;
        this.fuel = 10;
    }

    // Drive tiles tiles, each using 1 fuel, but only as many as the fuel allows. Return how many it drove.
    // Example: with 5 fuel, drive(8) returns 5 and leaves 0 fuel.
    public int drive(int tiles) {
        int driven = tiles;
        if (driven > fuel) {
            driven = fuel;
        }
        fuel = fuel - driven;
        tilesDriven = tilesDriven + driven;
        return driven;
    }

    // The fuel left.
    public int fuel() {
        return fuel;
    }

    // The total tiles driven so far.
    public int tilesDriven() {
        return tilesDriven;
    }

    // The name, a space, then (fuel N). Example: "Red (fuel 7)".
    public String describe() {
        return name + " (fuel " + fuel + ")";
    }
}
