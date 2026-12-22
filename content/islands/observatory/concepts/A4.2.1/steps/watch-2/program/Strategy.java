int[] readings = {35, 35, 60, 90, 90, 20};
for (int i = 0; i < readings.length; i++) {
    drone.watch("reading", readings[i]);
    // A duplicate is the same value as the reading before it.
    if (i == 0 || readings[i] != readings[i - 1]) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
