for (int y = 0; y < farm.height(); y++) {
    for (int x = 0; x < farm.width(); x++) {
        drone.plant(Crop.WHEAT);
        if (x < farm.width() - 1) {
            drone.moveEast();
        }
    }
    for (int back = 1; back < farm.width(); back++) {
        drone.moveWest();
    }
    if (y < farm.height() - 1) {
        drone.moveSouth();
    }
}
