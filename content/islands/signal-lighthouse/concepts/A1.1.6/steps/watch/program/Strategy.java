// The 4 stages overlap. Each cycle moves every instruction 1 stage on.
// 5 instructions: the first one finishes in cycle 4, then 1 more finishes in every cycle.
int stages = 4;
int instructions = 5;
int cycles = stages + instructions - 1;
for (int cycle = 1; cycle <= cycles; cycle++) {
    int finished = cycle - stages + 1;
    if (finished >= 1) {
        drone.plant(Crop.WHEAT);
        drone.watch("finished", finished);
        drone.moveEast();
    }
    drone.watch("cycle", cycle);
}
