// The control unit reads instruction pc. Operation 0 adds, operation 1 subtracts.
// The ALU does the sum and ac, the accumulator, keeps the result.
int[] operations = {0, 0, 1, 0};
int[] values = {3, 4, 2, 5};
int ac = 0;
for (int pc = 0; pc < operations.length; pc++) {
    if (operations[pc] == 0) {
        ac = ac + values[pc];
    } else {
        ac = ac - values[pc];
    }
    drone.plant(Crop.WHEAT);
    drone.watch("pc", pc);
    drone.watch("ac", ac);
    drone.moveEast();
}
