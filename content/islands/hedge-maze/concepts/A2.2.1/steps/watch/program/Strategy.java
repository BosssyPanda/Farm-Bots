// Each tile adds 1 more node to a network, from 2 nodes to 6 nodes.
// A star links each node to 1 centre. A mesh links every pair of nodes.
// Corn marks a size where the mesh needs more links than the star.
for (int nodes = 2; nodes <= 6; nodes++) {
    int star = nodes;
    int mesh = nodes * (nodes - 1) / 2;
    drone.watch("star links", star);
    drone.watch("mesh links", mesh);
    if (mesh > star) {
        drone.plant(Crop.CORN);
    } else {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
