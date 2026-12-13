for (int number = drone.scan().moisture(); number > 0; number = number / 10) {
    drone.plant(Crop.WHEAT);
    if (number >= 10) {
        drone.moveEast();
    }
}
