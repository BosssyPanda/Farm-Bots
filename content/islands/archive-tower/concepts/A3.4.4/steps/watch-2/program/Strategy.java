// 4 nodes, so a key's node is key % 4. Each node is a column.
int nodes = 4;
int[] keys = {6, 10, 14, 3};
for (int i = 0; i < keys.length; i++) {
    int node = keys[i] % nodes;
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
