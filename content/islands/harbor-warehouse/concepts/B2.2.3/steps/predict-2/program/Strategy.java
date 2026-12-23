int[] crates = {7, 2, 5, 8};
int[] stack = new int[6];
int size = 0;
for (int i = 0; i < 4; i++) {
    stack[size] = crates[i];
    size = size + 1;
    drone.moveEast();
}
for (int i = 0; i < 2; i++) {
    size = size - 1;
    drone.moveWest();
}
drone.watch("top", stack[size - 1]);
