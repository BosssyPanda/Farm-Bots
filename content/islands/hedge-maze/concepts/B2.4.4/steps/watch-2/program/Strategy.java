public class Strategy {
    public void run(Drone drone, Farm farm) { sow(drone, 6); }

    public void sow(Drone drone, int length) {
        drone.watch("length", length);
        if (length == 1) {
            drone.plant(Crop.CARROT);
            drone.moveEast();
        } else {
            sow(drone, length / 2);
            sow(drone, length - length / 2);
        }
    }
}
