// 6 requests reach 3 machines on tiles 0 to 2. Machine 0 is the server of the client-server model.
// In the peer-to-peer model, request r goes to machine r % 3, so every peer gets a share.
int machines = 3;
int[] serverLoad = new int[machines];
int[] peerLoad = new int[machines];
for (int r = 0; r < 6; r++) {
    serverLoad[0]++;
    peerLoad[r % machines]++;
}
drone.watch("server answers", serverLoad[0]);
for (int m = 0; m < machines; m++) {
    drone.watch("peer answers", peerLoad[m]);
    if (peerLoad[m] > 0) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
