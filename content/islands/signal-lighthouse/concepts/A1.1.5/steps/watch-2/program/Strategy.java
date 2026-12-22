// 2 is the ADD opcode. The 0 in cell 4 stops the program.
int[] memory = {25, 26, 27, 25, 0, 2, 3, 4};
int pc = 0;
int ac = 0;
while (memory[pc] != 0) {
    int ir = memory[pc];
    if (ir / 10 == 2) {
        ac = ac + memory[ir % 10];
    }
    pc++;
    drone.watch("ir", ir);
    drone.watch("ac", ac);
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
