int count = 0;
for (int i = 1; i < 8; i++) {
    if (i % 3 == 0) {
        count = count + i;
        drone.plant(Crop.WHEAT);
        drone.moveEast();
    }
}
drone.watch("count", count);
