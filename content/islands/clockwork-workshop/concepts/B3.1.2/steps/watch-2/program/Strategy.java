public class Strategy {
    public void run(Drone drone, Farm farm) {
        Hose hose = new Hose(2);
        int far = hose.reach(3);
        drone.watch("far", far);
        for (int i = 0; i < far; i++) {
            drone.plant(Crop.WHEAT);
            drone.moveEast();
        }
    }
}
