int[] actual = {10, 20, 30, 15, 25, 35};
int[] predicted = {10, 20, 30, 30, 10, 20};
// Plots 0 to 2 trained the model. Plots 3 to 5 are held out.
for (int i = 0; i < actual.length; i++) {
    int miss = Math.abs(actual[i] - predicted[i]);
    drone.watch("miss", miss);
    if (miss == 0) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
