// A CPU has 2 fast cores: 1 tick per step. A GPU has 8 slow cores: 3 ticks per step.
// Each of 8 items needs 4 steps. Each core takes 1 item per round.
int items = 8;
int steps = 4;
int cpuTicks = 0;
int left = items;
while (left > 0) {
    cpuTicks = cpuTicks + steps * 1;
    left = left - 2;
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
drone.watch("CPU ticks", cpuTicks);
int gpuTicks = 0;
left = items;
while (left > 0) {
    gpuTicks = gpuTicks + steps * 3;
    left = left - 8;
    drone.plant(Crop.CORN);
    drone.moveEast();
}
drone.watch("GPU ticks", gpuTicks);
