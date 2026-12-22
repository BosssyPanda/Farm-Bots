public class Loader {
    private Drone drone;
    private Meter meter;
    public Loader(Drone drone) {
        //<edit>
        this.meter = new Meter();
        this.drone = drone;
        //</edit>
    }
    public void run() {
        drone.watch("count", meter.add(1));
        drone.moveEast();
    }
}
