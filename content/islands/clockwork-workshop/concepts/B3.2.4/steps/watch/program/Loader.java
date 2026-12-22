public class Loader {
    private Drone drone;
    private Meter meter;
    public Loader(Drone drone) {
        this.drone = drone; // aggregation: handed in, so many Loaders can share it.
        this.meter = new Meter(); // composition: built inside, owned by this Loader only.
    }
    public void run() {
        drone.watch("count", meter.add(1));
        drone.moveEast();
    }
}
