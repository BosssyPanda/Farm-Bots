for (int i = 0; i < 3; i++) {
    drone.watch("i", i);
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
