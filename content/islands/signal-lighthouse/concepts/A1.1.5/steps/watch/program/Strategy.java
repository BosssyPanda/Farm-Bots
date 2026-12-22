// 14 is opcode 1 (LOAD) with address 4. 25 is opcode 2 (ADD) with address 5.
// Each cycle: fetch the instruction, decode it, execute it. 0 stops the program.
int[] memory = {14, 25, 0, 0, 4, 3, 0, 0};
int pc = 0;
int ac = 0;
while (memory[pc] != 0) {
    int mar = pc;
    int mdr = memory[mar];
    int ir = mdr;
    pc++;
    int opcode = ir / 10;
    int address = ir % 10;
    if (opcode == 1) {
        ac = memory[address];
    } else {
        ac = ac + memory[address];
    }
    drone.watch("ir", ir);
    drone.watch("ac", ac);
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
