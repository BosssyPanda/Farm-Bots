public class CarrotPlanter extends Planter {
    @Override
    public void put(Drone drone) {
        drone.plant(Crop.CARROT);
        drone.moveEast();
    }
}
