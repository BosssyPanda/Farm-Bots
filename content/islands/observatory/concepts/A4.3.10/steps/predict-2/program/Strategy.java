int[] actual = {12, 7, 20, 9};
int[] predicted = {10, 11, 19, 9};
int worst = 0;
for (int i = 0; i < actual.length; i++) {
    int miss = actual[i] - predicted[i];
    if (miss * miss > worst) {
        worst = miss * miss;
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
drone.watch("worst", worst);
