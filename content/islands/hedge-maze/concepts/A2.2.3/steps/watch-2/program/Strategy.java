int machines = 4;
int[] peerLoad = new int[machines];
for (int r = 0; r < 5; r++) {
    // Request r goes to peer r % machines.
    peerLoad[r % machines]++;
}
for (int m = 0; m < machines; m++) {
    drone.watch("peer answers", peerLoad[m]);
    if (peerLoad[m] > 1) {
        drone.plant(Crop.CORN);
    } else {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
