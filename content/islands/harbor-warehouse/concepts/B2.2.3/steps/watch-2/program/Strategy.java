int[] stack = new int[3];
int size = 0;
for (int i = 0; i < 4; i++) {
    if (size < stack.length) {
        stack[size] = 10 + i;
        drone.plant(Crop.CARROT);
        size = size + 1;
        drone.moveEast();
    } else {
        drone.watch("rejected", 10 + i);
    }
}
drone.watch("size", size);
drone.watch("isFull", size == stack.length);
