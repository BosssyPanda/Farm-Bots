int width = farm.width();
int tiles = width * farm.height();
for (int i = 0; i < tiles; i++) {
    for (int skip = 0; skip < 0; skip++) {
        drone.moveEast();
    }
    drone.plant(Crop.WHEAT);
    if (i < tiles - 1) {
        if (i % width == width - 1) {
            drone.moveSouth();
        } else if (i / width % 2 == 0) {
            drone.moveEast();
        } else {
            drone.moveWest();
        }
    }
}
