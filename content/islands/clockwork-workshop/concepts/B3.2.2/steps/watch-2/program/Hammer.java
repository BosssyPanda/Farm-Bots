public class Hammer extends Tool {
    @Override
    public void work(Drone drone) {
        drone.plant(Crop.CORN);
    }
}
