int total = 0;
for (int x = 0; x < farm.width(); x++) {
    total = total + drone.scan().moisture();
    if (x < farm.width() - 1) {
        drone.moveEast();
    }
}
if (total >= 30) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CARROT);
}
