// 6 keys are spread over 3 nodes. A key's node is key % 3, and each node is a column.
// Bossy walks to the node, plants wheat, goes back and moves down 1 row.
int nodes = 3;
for (int key = 0; key < 6; key++) {
    int node = key % nodes;
    drone.watch("key", key);
    drone.watch("node", node);
    for (int step = 0; step < node; step++) {
        drone.moveEast();
    }
    drone.plant(Crop.WHEAT);
    for (int step = 0; step < node; step++) {
        drone.moveWest();
    }
    drone.moveSouth();
}
