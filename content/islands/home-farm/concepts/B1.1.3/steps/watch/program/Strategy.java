for (int row = 1; row <= 3; row++) {
    for (int i = 0; i < row; i++) {
        drone.plant(Crop.WHEAT);
        drone.moveEast();
    }
    for (int i = 0; i < row; i++) {
        drone.moveWest();
    }
    drone.moveSouth();
}
