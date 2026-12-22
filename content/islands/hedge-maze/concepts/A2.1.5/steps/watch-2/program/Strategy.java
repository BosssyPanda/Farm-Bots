int bytes = 70;
int size = 30;
while (bytes > 0) {
    int piece = size;
    if (bytes < size) {
        piece = bytes;
    }
    drone.plant(Crop.WHEAT);
    drone.watch("segment bytes", piece);
    bytes = bytes - piece;
    drone.watch("bytes left", bytes);
    drone.moveEast();
}
