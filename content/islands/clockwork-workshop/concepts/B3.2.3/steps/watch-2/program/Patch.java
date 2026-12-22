public abstract class Patch {
    public abstract Crop crop();
    public void sow(Drone drone) {
        drone.plant(crop());
        drone.moveEast();
    }
}
