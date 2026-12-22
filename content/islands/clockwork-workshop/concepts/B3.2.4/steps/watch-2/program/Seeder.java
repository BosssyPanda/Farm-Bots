public class Seeder {
    private Tally tally;
    public Seeder(Tally tally) {
        this.tally = tally;
    }
    public void seed(Drone drone) {
        drone.watch("jobs", tally.add());
        drone.plant(Crop.WHEAT);
        drone.moveEast();
    }
}
