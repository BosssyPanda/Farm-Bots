int height = farm.height();
for (int y = 0; y < height; y++) {
    if (y % 2 == 0) {
        // Bossy is on (0, y): plant east to (y, y).
        for (int x = 0; x <= y; x++) {
            drone.plant(Crop.WHEAT);
            if (x < y) {
                drone.moveEast();
            }
        }
    } else {
        // Bossy is on (y - 1, y): step east to (y, y), then plant west to (0, y).
        drone.moveEast();
        for (int x = y; x >= 0; x--) {
            drone.plant(Crop.WHEAT);
            if (x > 0) {
                drone.moveWest();
            }
        }
    }
    if (y < height - 1) {
        drone.moveSouth();
    }
}
