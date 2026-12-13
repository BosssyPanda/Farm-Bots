int width = farm.width();
for (int x = 0; x < width; x++) {
    drone.plant(Crop.WHEAT);
    if (x < width - 1) {
        drone.moveEast();
    }
}
