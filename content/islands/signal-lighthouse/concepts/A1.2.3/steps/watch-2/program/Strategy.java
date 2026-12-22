// OR gives true when at least 1 input is true. Java writes OR as ||.
boolean[] a = {false, false, true, true};
boolean[] b = {false, true, false, true};
for (int row = 0; row < 4; row++) {
    boolean out = a[row] || b[row];
    drone.watch("out", out);
    if (out) {
        drone.plant(Crop.WHEAT);
    } else {
        drone.plant(Crop.CARROT);
    }
    drone.moveEast();
}
