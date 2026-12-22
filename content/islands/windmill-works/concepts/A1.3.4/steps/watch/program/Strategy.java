// Polling: the CPU asks a device again and again if an event happened.
// An interrupt: the device tells the CPU when an event happens.
// signal[t] is 1 when an event happens at tick t.
// % gives the rest of a division: t % 3 is 0 at ticks 0, 3, 6.
int[] signal = {0, 1, 0, 0, 0, 0, 1, 0, 0};
int checks = 0;
int interrupts = 0;
for (int t = 0; t < signal.length; t++) {
    if (t % 3 == 0) {
        checks++;
        drone.plant(Crop.WHEAT);
    }
    if (signal[t] == 1) {
        interrupts++;
    }
    drone.watch("checks", checks);
    drone.watch("interrupts", interrupts);
    drone.moveEast();
}
