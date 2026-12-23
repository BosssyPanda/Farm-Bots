for (int i = 0; i < 3; i++) {
    drone.moveEast();
    drone.plant(Crop.WHEAT);
}
drone.moveEast();
drone.plant(Crop.PUMPKIN);
