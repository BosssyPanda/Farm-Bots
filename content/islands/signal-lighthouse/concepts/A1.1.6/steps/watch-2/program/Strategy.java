int stages = 3;
int instructions = 4;
int cycles = stages + instructions - 1;
for (int cycle = 1; cycle <= cycles; cycle++) {
    if (cycle < stages) {
        drone.plant(Crop.CARROT);
    } else {
        drone.plant(Crop.WHEAT);
    }
    drone.watch("cycle", cycle);
    drone.moveEast();
}
drone.watch("cycles without pipeline", stages * instructions);
