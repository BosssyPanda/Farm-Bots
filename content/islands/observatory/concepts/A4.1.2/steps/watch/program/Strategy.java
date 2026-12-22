// A device with 4 units does up to 4 operations in 1 round. 12 operations take 3 rounds.
// Bossy plants wheat for each operation. The inspector shows the round.
int work = 12;
int units = 4;
int done = 0;
int round = 0;
while (done < work) {
    round++;
    for (int u = 0; u < units; u++) {
        drone.watch("round", round);
        drone.plant(Crop.WHEAT);
        drone.moveEast();
        done++;
    }
}
drone.watch("rounds", round);
