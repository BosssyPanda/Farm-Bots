public class Strategy {
    public void run(Drone drone, Farm farm) {
        plantRow(drone, 3);
        plantRow(drone, 2);
    }

    public void plantRow(Drone drone, int tiles) {
        for (int i = 0; i < tiles; i++) {
            drone.plant(Crop.CORN);
            drone.moveEast();
        }
    }
}
