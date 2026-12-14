int moisture = drone.scan().moisture();
if (moisture < 30) {
    drone.plant(Crop.CARROT);
} else if (moisture < 70) {
    drone.moveEast();
    drone.plant(Crop.CARROT);
} else {
    drone.moveEast();
    drone.moveEast();
    drone.plant(Crop.CARROT);
}
