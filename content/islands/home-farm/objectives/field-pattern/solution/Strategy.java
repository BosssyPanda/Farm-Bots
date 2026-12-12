int height = farm.height();
for (int y = 0; y < height; y++) {
    for (int x = 0; x <= y; x++) {
        drone.plant(Crop.WHEAT);
        if (x < y) {
            drone.moveEast();
        }
    }
    for (int back = 0; back < y; back++) {
        drone.moveWest();
    }
    if (y < height - 1) {
        drone.moveSouth();
    }
}
