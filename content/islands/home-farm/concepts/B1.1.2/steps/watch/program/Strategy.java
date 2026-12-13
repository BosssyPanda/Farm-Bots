public class Strategy {
    public void run(Drone drone, Farm farm) {
        plantRow(drone);
        goBack(drone);
    }

    public void plantRow(Drone drone) {
        for (int i = 0; i < 3; i++) {
            drone.plant(Crop.WHEAT);
            drone.moveEast();
        }
    }

    public void goBack(Drone drone) {
        for (int i = 0; i < 3; i++) {
            drone.moveWest();
        }
    }
}
