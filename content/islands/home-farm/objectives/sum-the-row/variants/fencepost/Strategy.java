int total = drone.scan().moisture();
for (int x = 1; x < farm.width(); x++) {
    drone.moveEast();
    total = total + drone.scan().moisture();
}
if (total < 30) {
    drone.plant(Crop.CARROT);
} else {
    drone.plant(Crop.WHEAT);
}
