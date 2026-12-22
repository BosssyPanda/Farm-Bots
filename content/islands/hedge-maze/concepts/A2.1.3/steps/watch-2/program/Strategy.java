int[] table = {5, 18, 44, 2, 37};
int[] frames = {37, 5, 44};
for (int port = 0; port < table.length; port++) {
    for (int f = 0; f < frames.length; f++) {
        if (table[port] == frames[f]) {
            drone.plant(Crop.WHEAT);
            drone.watch("frame", frames[f]);
            drone.watch("send to port", port);
        }
    }
    drone.moveEast();
}
