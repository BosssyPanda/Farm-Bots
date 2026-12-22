int total = 0;
for (int nodes = 1; nodes <= 6; nodes++) {
    // The new node links to all the nodes before it.
    int added = nodes - 1;
    total = total + added;
    drone.watch("links added", added);
    drone.watch("mesh links", total);
    if (added >= 3) {
        drone.plant(Crop.CORN);
    } else {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
