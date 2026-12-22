// Each tile is 1 node of a distributed system. 1 means the node is up and 0 means it is down.
// A central system needs node 0. A distributed system works while any node is up.
int[] up = {0, 1, 1, 0, 1, 1};
int nodesUp = 0;
for (int i = 0; i < up.length; i++) {
    if (up[i] == 1) {
        nodesUp++;
        drone.plant(Crop.WHEAT);
    }
    drone.watch("nodes up", nodesUp);
    drone.moveEast();
}
drone.watch("central works", up[0]);
