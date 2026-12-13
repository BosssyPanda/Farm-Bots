int width = farm.width();
int height = farm.height();
for (int y = 0; y < height; y++) {
    drone.plant(Crop.WHEAT);
    for (int x = 1; x < width; x++) {
        drone.moveEast();
        drone.plant(Crop.WHEAT);
    }
    while (drone.x() > 0) {
        drone.moveWest();
    }
    if (y < height - 1) {
        drone.moveSouth();
    }
}
