public class Strategy {
    public void run(Drone drone, Farm farm) {
        Tractor red = new Tractor(/*<edit>*/6/*</edit>*/);
        int driven = red.drive(7);
        for (int i = 0; i < driven; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.CORN);
    }
}
