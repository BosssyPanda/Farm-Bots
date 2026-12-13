int width = farm.width();
int height = farm.height();
for (int y = 0; y < height; y++) {
    for (int x = 0; x < width; x++) {
        drone.plant(Crop.WHEAT);
        if (x < width - 1) {
            if (y % 2 == 0) {
                drone.moveEast();
            } else {
                drone.moveWest();
            }
        }
    }
    if (y < height - 1) {
        drone.moveSouth();
    }
}
