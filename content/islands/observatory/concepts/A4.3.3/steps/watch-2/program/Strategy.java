int[] actual = {0, 0, 1, 0, 1, 0};
for (int i = 0; i < actual.length; i++) {
    int predicted = 0;
    if (actual[i] == 0 && predicted == 0) {
        drone.watch("outcome", "TN");
        drone.plant(Crop.WHEAT);
    } else if (actual[i] == 1 && predicted == 0) {
        drone.watch("outcome", "FN");
        drone.plant(Crop.CORN);
    }
    drone.moveEast();
}
