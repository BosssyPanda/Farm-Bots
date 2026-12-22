public class Strategy {
    public void run(Drone drone, Farm farm) {
        Latch latch = new Latch();
        for (int guess = 1; guess <= 6; guess++) {
            boolean open = latch.tryCode(guess);
            drone.watch("guess", guess);
            drone.watch("open", open);
            drone.moveEast();
            if (open) {
                drone.plant(Crop.WHEAT);
            }
        }
    }
}
