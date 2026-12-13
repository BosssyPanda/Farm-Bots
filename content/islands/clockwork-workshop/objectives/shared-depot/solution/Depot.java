// Given. You do not change this file.
public class Depot {
    private int fuel;

    public Depot(int fuel) {
        this.fuel = fuel;
    }

    // Gives up to wanted units, never more than the depot has, and returns what it gave.
    public int take(int wanted) {
        int given = wanted;
        if (given > fuel) {
            given = fuel;
        }
        fuel = fuel - given;
        return given;
    }

    public int left() {
        return fuel;
    }
}
