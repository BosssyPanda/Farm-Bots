int height = farm.height();
for (int y = 0; y < height; y++) {
    for (int x = 0; x < height; x++) {
        drone.plant(Crop.WHEAT);
        if (x < height - 1) {
            drone.moveEast();
        }
    }
    for (int back = 1; back < height; back++) {
        drone.moveWest();
    }
    if (y < height - 1) {
        drone.moveSouth();
    }
}
