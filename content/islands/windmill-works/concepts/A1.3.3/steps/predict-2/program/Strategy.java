int[] queue = {1, 0, 1, 0};
int[] minutes = {4, 3, 2, 5};
int clock = 0;
for (int level = 0; level < 2; level++) {
    for (int i = 0; i < queue.length; i++) {
        if (queue[i] == level) {
            drone.watch("start", clock);
            clock = clock + minutes[i];
            drone.plant(Crop.CARROT);
            drone.moveEast();
        }
    }
}
