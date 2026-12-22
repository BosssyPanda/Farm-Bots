int[] stock = {5, 7, 6};
// Stores 2 in slot 1. The old 7 is gone.
stock[1] = 2;
drone.watch("length", stock.length);
for (int i = 0; i < stock.length; i++) {
    drone.watch("slot", i);
    drone.watch("stock", stock[i]);
    if (stock[i] > 4) {
        drone.plant(Crop.WHEAT);
    } else {
        drone.plant(Crop.CARROT);
    }
    drone.moveEast();
}
