for (int i = 0; i < 3; i++) {
    int moisture = drone.scan().moisture();
    if (moisture ________ 55) {
        drone.plant(Crop.CARROT);
    } else if (moisture ________ 90) {
        drone.plant(Crop.PUMPKIN);
    } else {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
