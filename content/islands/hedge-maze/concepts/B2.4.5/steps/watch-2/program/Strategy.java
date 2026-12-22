public class Strategy {
    public void run(Drone drone, Farm farm) {
        grow(drone, 3);
    }

    public void grow(Drone drone, int left) {
        if (left > 0) {
            drone.moveEast();
            grow(drone, left - 1);
            // This line waits until the call above has returned.
            drone.watch("left", left);
            drone.moveWest();
            drone.plant(Crop.PUMPKIN);
        }
    }
}
