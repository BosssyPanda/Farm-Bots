// Chart: Decision: moisture > 80 ?  Yes: plant pumpkin  No: go on
for (int i = 0; i < 3; i++) {
    int moisture = drone.scan().moisture();
    drone.watch("moisture", moisture);
    if (moisture > 80) {
        drone.plant(Crop.PUMPKIN);
    }
    drone.moveEast();
}
