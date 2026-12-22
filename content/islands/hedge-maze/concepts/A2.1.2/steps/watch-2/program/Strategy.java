int[] up = {0, 0, 0, 0};
int nodesUp = 0;
for (int i = 0; i < up.length; i++) {
    if (up[i] == 1) {
        nodesUp++;
        drone.plant(Crop.WHEAT);
    } else {
        drone.plant(Crop.PUMPKIN);
    }
    drone.moveEast();
}
drone.watch("nodes up", nodesUp);
drone.watch("central works", up[0] == 1);
drone.watch("distributed works", nodesUp > 0);
