public class Digger {
    private Tally tally;
    public Digger(Tally tally) {
        this.tally = tally; // aggregation: handed in, not built here
    }
    public void dig(Drone drone) {
        drone.watch("jobs", tally.add());
        drone.moveEast();
    }
}
