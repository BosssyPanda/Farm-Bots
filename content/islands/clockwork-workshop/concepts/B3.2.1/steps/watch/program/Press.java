// Press is a subclass of Machine. extends links them: a Press is a Machine (the "is-a" test).
// Inheritance: a subclass reuses what its superclass has.
public class Press extends Machine {
    @Override // override: write a new work() that replaces the inherited one.
    public void work(Drone drone) {
        super.work(drone); // super: the superclass's version. Run it first.
        drone.plant(Crop.WHEAT);
    }
}
