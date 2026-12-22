// A CPU has 2 fast cores: 1 tick per step. A GPU has 8 slow cores: 3 ticks per step.
int steps = 3;
int cpuTicks = 0;
for (int left = 4; left > 0; left = left - 2) {
    cpuTicks = cpuTicks + steps * 1;
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
int gpuTicks = 0;
for (int left = 4; left > 0; left = left - 8) {
    gpuTicks = gpuTicks + steps * 3;
    drone.plant(Crop.CORN);
    drone.moveEast();
}
drone.watch("ticks CPU vs GPU", cpuTicks + " vs " + gpuTicks);
