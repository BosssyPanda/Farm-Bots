int blockSize = 3;
for (int address = 0; address < 7; address++) {
    // Whole-number division gives the block of the address.
    int subnet = address / blockSize;
    drone.watch("address", address);
    drone.watch("subnet", subnet);
    if (subnet == 0) {
        drone.plant(Crop.WHEAT);
    } else if (subnet == 1) {
        drone.plant(Crop.CORN);
    } else {
        drone.plant(Crop.PUMPKIN);
    }
    drone.moveEast();
}
