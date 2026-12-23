int moisture = drone.scan().moisture();
if (moisture < 40) {
    drone.plant(Crop.WHEAT);
} else if (moisture < 80) {
    drone.moveEast();
    drone.plant(Crop.WHEAT);
} else {
    drone.moveEast();
    drone.moveEast();
    drone.plant(Crop.WHEAT);
}
