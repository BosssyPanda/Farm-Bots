drone.plant(Crop.WHEAT);
for (int x = 1; x < farm.width(); x++) {
    drone.moveEast();
    drone.plant(Crop.WHEAT);
}
