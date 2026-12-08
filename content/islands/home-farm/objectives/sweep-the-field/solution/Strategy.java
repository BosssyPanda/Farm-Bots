int width = farm.width();
int height = farm.height();
for (int y = 0; y < height; y++) {
    for (int x = 0; x < width; x++) {
        drone.plant(Crop.WHEAT);
        if (x < width - 1) {
            drone.moveEast();
        }
    }
    for (int back = 1; back < width; back++) {
        drone.moveWest();
    }
    if (y < height - 1) {
        drone.moveSouth();
    }
}
