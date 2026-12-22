// Each tile is 1 link, and its length in metres decides its kind of network.
// A PAN (1) reaches up to 10 metres and a LAN (2) up to 1000. A WAN (3) reaches farther.
int[] metres = {3, 40, 700, 9000};
for (int i = 0; i < metres.length; i++) {
    if (metres[i] <= 10) {
        drone.plant(Crop.WHEAT);
        drone.watch("kind", 1);
    } else if (metres[i] <= 1000) {
        drone.plant(Crop.CORN);
        drone.watch("kind", 2);
    } else {
        drone.plant(Crop.PUMPKIN);
        drone.watch("kind", 3);
    }
    drone.moveEast();
}
