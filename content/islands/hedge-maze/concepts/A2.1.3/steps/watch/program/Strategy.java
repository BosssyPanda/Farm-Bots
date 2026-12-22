// A switch has 4 ports. table[port] is the address of the device on that port.
// A frame is a small package of data. This frame is for address 16. The switch sends it only to its port.
int[] table = {21, 9, 30, 16};
int address = 16;
for (int port = 0; port < table.length; port++) {
    if (table[port] == address) {
        drone.plant(Crop.WHEAT);
        drone.watch("send to port", port);
    }
    drone.moveEast();
}
