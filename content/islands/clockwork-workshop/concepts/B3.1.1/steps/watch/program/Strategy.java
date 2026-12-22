public class Strategy {
    // Strategy is a class too. new builds an object from a class.
    public void run(Drone drone, Farm farm) {
        Cart red = new Cart();
        red.forward(3);
        drone.watch("position", red.position());
        for (int i = 0; i < red.position(); i++) {
            drone.moveEast();
        }
        drone.plant(Crop.WHEAT);
    }
}
