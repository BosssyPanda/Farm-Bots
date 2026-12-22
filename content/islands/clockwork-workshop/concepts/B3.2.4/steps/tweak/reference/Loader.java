public class Loader {
    private Depot depot;
    public Loader(Depot depot) {
        this.depot = depot;
    }
    public int run(int units) {
        return depot.take(units);
    }
}
