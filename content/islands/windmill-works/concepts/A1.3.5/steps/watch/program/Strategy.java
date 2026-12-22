// Multitasking: the OS keeps many tasks in progress and shares resources.
// Contention: 2 tasks need the same resource, so 1 must wait.
// waitsFor[i] is the task that task i waits for.
// Deadlock: tasks wait for each other in a circle, and none can go on.
int[] waitsFor = {1, 2, 0};
int task = 0;
for (int step = 0; step < waitsFor.length; step++) {
    task = waitsFor[task];
    drone.watch("task", task);
    drone.moveEast();
    if (task == 0) {
        drone.plant(Crop.WHEAT);
    }
}
