public class Loader {
    private Drone drone;
    private Meter meter;
    public Loader(Drone drone) {
        //<edit>
        this.drone = new Drone();
        this.meter = new Meter();
        //</edit>
    }
    public void run() {
        drone.watch("count", meter.add(1));
        drone.moveEast();
    }
}
