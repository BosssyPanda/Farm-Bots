int work = 6;
int units = 4;
int done = 0;
int round = 0;
while (done < work) {
    round++;
    for (int u = 0; u < units && done < work; u++) {
        drone.watch("round", round);
        drone.plant(Crop.WHEAT);
        drone.moveEast();
        done++;
    }
}
drone.watch("rounds", round);
