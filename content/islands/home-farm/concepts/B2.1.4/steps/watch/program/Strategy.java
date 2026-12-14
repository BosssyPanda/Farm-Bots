for (int i = 1; i < 4; i++) {
    drone.watch("i", i);
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
