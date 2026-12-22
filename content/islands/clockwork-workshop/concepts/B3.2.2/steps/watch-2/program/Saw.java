public class Saw extends Tool {
    @Override
    public void work(Drone drone) {
        drone.plant(Crop.CARROT);
    }
}
