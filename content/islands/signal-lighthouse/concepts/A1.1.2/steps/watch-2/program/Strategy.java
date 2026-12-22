int pixels = 7;
int cores = 3;
int done = 0;
int round = 0;
while (done < pixels) {
    round++;
    for (int core = 0; core < cores && done < pixels; core++) {
        drone.plant(Crop.WHEAT);
        drone.moveEast();
        done++;
    }
    drone.watch("round", round);
    drone.watch("pixels done", done);
}
