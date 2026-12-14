for (int i = 0; i < 3; i++) {
    int moisture = drone.scan().moisture();
    drone.watch("moisture", moisture);
    if (moisture < 30) {
        drone.plant(Crop.WHEAT);
    } else {
        drone.plant(Crop.CORN);
    }
    drone.moveEast();
}
