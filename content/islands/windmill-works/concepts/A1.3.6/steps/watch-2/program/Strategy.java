int target = 2;
for (int k = 0; k < 6; k++) {
    drone.moveEast();
}
for (int step = 0; step < 3; step++) {
    int output = drone.x();
    int error = target - output;
    int change = error / 2;
    // The error is negative, so -change is the tiles to go back.
    for (int k = 0; k < -change; k++) {
        drone.moveWest();
    }
    drone.watch("error", error);
    drone.watch("change", change);
}
