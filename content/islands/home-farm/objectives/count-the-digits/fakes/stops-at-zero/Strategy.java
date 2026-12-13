int number = drone.scan().moisture();
while (number % 10 != 0) {
    drone.plant(Crop.WHEAT);
    number = number / 10;
    if (number % 10 != 0) {
        drone.moveEast();
    }
}
