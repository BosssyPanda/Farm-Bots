// Each tile is 1 packet. lost[i] is 1 when packet i is lost on its first send.
// UDP sends each packet once. TCP sends a lost packet once more, so that it arrives.
int[] lost = {0, 1, 0, 0, 1, 0};
int udpArrived = 0;
int tcpSends = 0;
for (int i = 0; i < lost.length; i++) {
    tcpSends++;
    if (lost[i] == 0) {
        udpArrived++;
        drone.plant(Crop.WHEAT);
    } else {
        tcpSends++;
    }
    drone.watch("udp arrived", udpArrived);
    drone.watch("tcp sends", tcpSends);
    drone.moveEast();
}
