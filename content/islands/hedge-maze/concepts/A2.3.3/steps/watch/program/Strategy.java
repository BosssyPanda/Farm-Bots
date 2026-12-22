// 4 packets arrive out of order. sequence[i] is the place of packet i in the message.
// payload[i] is its data. Bossy builds the message, then walks along it, 1 tile for each part.
int[] sequence = {2, 0, 3, 1};
int[] payload = {30, 10, 40, 20};
int[] message = new int[4];
for (int i = 0; i < sequence.length; i++) {
    message[sequence[i]] = payload[i];
}
for (int place = 0; place < message.length; place++) {
    drone.watch("data", message[place]);
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
