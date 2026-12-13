// Build a Loader. Keep the depot you are given. Build a meter of your own.
// run(units) takes up to units from the depot and adds what it got to the meter. moved() is the meter's total.
public class Loader {
    private Depot depot;
    private Meter meter = new Meter();

    public Loader(Depot depot) {
        this.depot = depot;
    }

    public void run(int units) {
        int got = depot.take(units);
        meter.add(got);
    }

    public int moved() {
        return meter.total();
    }
}
