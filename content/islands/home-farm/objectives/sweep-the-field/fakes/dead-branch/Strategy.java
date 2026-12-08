int width = farm.width();
int tiles = width * farm.height();
if (tiles < 0) {
    for (int y = 0; y < farm.height(); y++) {
        for (int x = 0; x < width; x++) {
            drone.plant(Crop.WHEAT);
        }
    }
}
for (int i = 0; i < tiles; i++) {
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
