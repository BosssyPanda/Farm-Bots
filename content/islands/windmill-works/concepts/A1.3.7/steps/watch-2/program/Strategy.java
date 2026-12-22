int[] moisture = {42, 28, 30, 20, 31};
for (int i = 0; i < moisture.length; i++) {
    int reading = moisture[i];
    drone.watch("reading", reading);
    if (reading < 30) {
        drone.watch("valve", "open");
        drone.plant(Crop.CORN);
    } else {
        drone.watch("valve", "closed");
    }
    drone.moveEast();
}
