// A message goes down 4 layers, and each layer adds a header. Then it goes up and loses them.
// header[0] is the application layer. header[3] is the network interface layer.
int[] header = {6, 5, 4, 3};
int size = 60;
for (int layer = 0; layer < header.length; layer++) {
    size = size + header[layer];
    drone.plant(Crop.WHEAT);
    drone.watch("size going down", size);
    drone.moveEast();
}
for (int layer = header.length - 1; layer >= 0; layer--) {
    size = size - header[layer];
    drone.plant(Crop.CORN);
    drone.watch("size going up", size);
    drone.moveEast();
}
