int[] minutes = {4, 1, 1};
int[] delay = new int[minutes.length];
int clock = 0;
for (int i = 0; i < minutes.length; i++) {
    delay[i] = clock;
    drone.watch("process", i);
    drone.watch("wait", delay[i]);
    for (int m = 0; m < minutes[i]; m++) {
        drone.moveEast();
    }
    clock = clock + minutes[i];
    drone.plant(Crop.CORN);
}
