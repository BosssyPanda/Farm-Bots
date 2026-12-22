public class Flag extends Marker {
    @Override
    public void mark(Drone drone) {
        drone.plant(Crop.PUMPKIN);
    }
}
