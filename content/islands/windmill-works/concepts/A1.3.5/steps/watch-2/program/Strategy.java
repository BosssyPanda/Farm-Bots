int[] waitsFor = {1, 2, -1};
int task = 0;
for (int step = 0; step < 3; step++) {
    int next = waitsFor[task];
    drone.watch("task", task);
    if (next == -1) {
        drone.plant(Crop.CORN);
    } else {
        task = next;
        drone.moveEast();
    }
}
