public class Loader {
    private Drone drone;
    private Meter meter;
    public Loader(Drone drone) {
        this.drone = ________;
        this.meter = ________ Meter();
    }
    public void run() {
        drone.watch("count", meter.________(1));
        drone.moveEast();
    }
}
