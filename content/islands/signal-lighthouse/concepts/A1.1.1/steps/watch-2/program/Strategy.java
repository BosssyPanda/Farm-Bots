// Operation 0 adds the value, operation 1 subtracts it.
int[] operations = {0, 1, 1, 0};
int[] values = {2, 5, 4, 9};
int ac = 0;
for (int pc = 0; pc < operations.length; pc++) {
    if (operations[pc] == 0) {
        ac = ac + values[pc];
    } else {
        ac = ac - values[pc];
    }
    drone.watch("ac", ac);
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
