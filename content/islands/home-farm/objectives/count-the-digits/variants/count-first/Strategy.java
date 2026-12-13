int number = drone.scan().moisture();
int digits = 0;
while (number > 0) {
    digits++;
    number = number / 10;
}
for (int i = 0; i < digits; i++) {
    drone.plant(Crop.WHEAT);
    if (i < digits - 1) {
        drone.moveEast();
    }
}
