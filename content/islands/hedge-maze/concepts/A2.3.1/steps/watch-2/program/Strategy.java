int[] hosts = {41, 15, 28, 9};
int reply = 5003;
for (int i = 0; i < hosts.length; i++) {
    int port = 5000 + i;
    drone.watch("host", hosts[i]);
    drone.watch("port", port);
    // The router sends the reply to the host that owns this port.
    if (port == reply) {
        drone.plant(Crop.CORN);
    } else {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
