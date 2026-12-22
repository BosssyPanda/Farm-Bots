int[] lost = {1, 1, 0, 1, 1};
int tcp = 0;
for (int i = 0; i < lost.length; i++) {
    // 1 send, plus 1 more when the packet is lost.
    tcp = tcp + 1 + lost[i];
    if (lost[i] == 0) {
        drone.plant(Crop.WHEAT);
    } else {
        drone.plant(Crop.CARROT);
    }
    drone.watch("tcp sends", tcp);
    drone.moveEast();
}
