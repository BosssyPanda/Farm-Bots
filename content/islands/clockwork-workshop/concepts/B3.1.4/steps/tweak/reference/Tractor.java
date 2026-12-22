public class Tractor {
    private int fuel;
    public Tractor(int fuel) {
        this.fuel = fuel;
    }
    // drive returns the tiles it really drove: no more than the fuel.
    public int drive(int tiles) {
        int driven = tiles;
        if (driven > fuel) {
            driven = fuel;
        }
        fuel = fuel - driven;
        return driven;
    }
}
