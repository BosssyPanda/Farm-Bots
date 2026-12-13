int height = farm.height();
for (int y = 0; y < height; y++) {
    drone.plant(Crop.WHEAT);
    if (y > 0) {
        drone.moveEast();
        drone.plant(Crop.WHEAT);
    }
    if (y > 1) {
        drone.moveEast();
        drone.plant(Crop.WHEAT);
    }
    if (y > 2) {
        drone.moveEast();
        drone.plant(Crop.WHEAT);
    }
    if (y > 3) {
        drone.moveEast();
        drone.plant(Crop.WHEAT);
    }
    if (y > 4) {
        drone.moveEast();
        drone.plant(Crop.WHEAT);
    }
    if (y > 5) {
        drone.moveEast();
        drone.plant(Crop.WHEAT);
    }
    if (y > 6) {
        drone.moveEast();
        drone.plant(Crop.WHEAT);
    }
    for (int back = 0; back < y; back++) {
        drone.moveWest();
    }
    if (y < height - 1) {
        drone.moveSouth();
    }
}
