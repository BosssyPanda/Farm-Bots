int moisture = drone.scan().moisture();
if (moisture < 30) {
    drone.plant(Crop.CARROT);
} else if (moisture < 70) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CORN);
}
drone.moveEast();
moisture = drone.scan().moisture();
if (moisture < 30) {
    drone.plant(Crop.CARROT);
} else if (moisture < 70) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CORN);
}
drone.moveEast();
moisture = drone.scan().moisture();
if (moisture < 30) {
    drone.plant(Crop.CARROT);
} else if (moisture < 70) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CORN);
}
if (farm.width() > 3) {
    drone.moveEast();
    drone.plant(Crop.WHEAT);
}
