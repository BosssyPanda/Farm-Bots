public abstract class Patch {
    public abstract Crop crop();
    public void sow(Drone drone) {
        for (int i = 0; i < 3; i++) {
            drone.watch("tile", i);
            drone.plant(crop());
            drone.moveEast();
        }
    }
}
