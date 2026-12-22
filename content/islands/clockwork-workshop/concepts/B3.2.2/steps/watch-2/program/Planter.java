public class Planter {
    public void put(Drone drone) {
        drone.plant(Crop.WHEAT);
        drone.moveEast();
    }
}
