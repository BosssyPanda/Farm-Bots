public class Strategy {
    public void run(Drone drone, Farm farm) {
        // new passes the 4 to the constructor.
        Tractor red = new Tractor(4);
        drone.watch("fuel", red.fuel());
        for (int i = 0; i < red.fuel(); i++) {
            drone.moveEast();
        }
        drone.plant(Crop.CORN);
    }
}
