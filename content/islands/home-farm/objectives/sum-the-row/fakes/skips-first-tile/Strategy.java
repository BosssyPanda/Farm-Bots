int total = 0;
for (int x = 1; x < farm.width(); x++) {
    drone.moveEast();
    total = total + drone.scan().moisture();
}
if (total >= 30) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CARROT);
}
