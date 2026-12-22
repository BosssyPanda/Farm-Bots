public class CornPlanter extends Planter {
    @Override
    public void put(Drone drone) {
        drone.plant(Crop.CORN);
        drone.moveEast();
    }
}
