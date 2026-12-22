public class Strategy {
    public void run(Drone drone, Farm farm) {
        Latch latch = new Latch();
        for (int guess = 1; guess <= 6; guess++) {
            latch.tryCode(guess);
            drone.watch("guess", guess);
            drone.watch("open", latch.isOpen());
            drone.moveEast();
            if (latch.isOpen()) {
                drone.plant(Crop.WHEAT);
            }
        }
    }
}
