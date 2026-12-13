// Build a Loader. Keep the depot you are given. Build a meter of your own.
// run(units) takes up to units from the depot and adds what it got to the meter. moved() is the meter's total.
public class Loader {
    private Depot depot;
    private Meter meter;

    public Loader(Depot depot) {
        this.depot = depot;
        this.meter = new Meter();
    }

    public void run(int units) {
        meter.add(depot.take(units));
    }

    public int moved() {
        return meter.total();
    }
}
