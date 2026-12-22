public class Loader {
    private Drone drone;
    private Meter meter;
    public Loader(Drone drone) {
        //<edit>
        // Write 2 lines here: keep the drone you are handed, then build a Meter of your own.
        //</edit>
    }
    public void run() {
        drone.watch("count", meter.add(1));
        drone.moveEast();
    }
}
