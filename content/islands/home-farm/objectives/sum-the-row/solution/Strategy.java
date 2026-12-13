int width = farm.width();
int total = 0;
for (int x = 0; x < width; x++) {
    total = total + drone.scan().moisture();
    if (x < width - 1) {
        drone.moveEast();
    }
}
if (total >= 30) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CARROT);
}
