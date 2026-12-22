// A GPU has many cores. In each round every core brightens 1 pixel, all at the same time.
int pixels = 8;
int cores = 4;
int left = pixels;
int round = 0;
while (left > 0) {
    int busy = cores;
    if (left < cores) {
        busy = left;
    }
    for (int core = 0; core < busy; core++) {
        drone.plant(Crop.WHEAT);
        drone.moveEast();
    }
    left = left - busy;
    round++;
    drone.watch("round", round);
    drone.watch("pixels left", left);
}
