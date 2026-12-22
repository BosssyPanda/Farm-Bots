public class Loader {
    private Meter meter;
    public Loader(Meter meter) {
        this.meter = meter; // aggregation: handed in, not built here
    }
    public void run(Drone drone) {
        drone.watch("count", meter.add(1));
        drone.moveEast();
    }
}
