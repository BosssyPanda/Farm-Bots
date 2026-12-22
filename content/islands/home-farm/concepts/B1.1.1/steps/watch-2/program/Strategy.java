// The rule: pumpkin above 90, carrot otherwise.
for (int i = 0; i < 4; i++) {
    int moisture = drone.scan().moisture();
    drone.watch("moisture", moisture);
    if (moisture > 90) {
        drone.plant(Crop.PUMPKIN);
    } else {
        drone.plant(Crop.CARROT);
    }
    drone.moveEast();
}
