int number = drone.scan().moisture();
drone.plant(Crop.WHEAT);
while (number > 0) {
    number = number / 10;
    drone.moveEast();
    drone.plant(Crop.WHEAT);
}
