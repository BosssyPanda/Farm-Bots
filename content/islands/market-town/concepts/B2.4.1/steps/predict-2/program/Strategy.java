int steps = 0;
for (int i = 0; i < 3; i++) {
    steps = steps + 1;
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
for (int row = 0; row < 2; row++) {
    for (int col = 0; col < 4; col++) {
        steps = steps + 1;
    }
    drone.plant(Crop.CORN);
    drone.moveEast();
}
drone.watch("steps", steps);
