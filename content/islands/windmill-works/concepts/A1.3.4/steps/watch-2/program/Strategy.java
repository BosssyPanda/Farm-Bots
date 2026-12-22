int[] signal = {0, 0, 0, 0, 0, 1, 0, 0, 0};
int interrupts = 0;
for (int t = 0; t < signal.length; t++) {
    if (t % 4 == 0) {
        drone.plant(Crop.WHEAT);
    }
    if (signal[t] == 1) {
        interrupts++;
    }
    drone.watch("interrupts", interrupts);
    drone.moveEast();
}
