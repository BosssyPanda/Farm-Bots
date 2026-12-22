int[] metres = {10, 11, 1000, 1001};
for (int i = 0; i < metres.length; i++) {
    drone.watch("metres", metres[i]);
    // <= counts the limit itself.
    if (metres[i] <= 10) {
        drone.plant(Crop.WHEAT);
    } else if (metres[i] <= 1000) {
        drone.plant(Crop.CORN);
    } else {
        drone.plant(Crop.PUMPKIN);
    }
    drone.moveEast();
}
