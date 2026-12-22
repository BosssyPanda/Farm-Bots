// Training data has features and a label. A feature is 1 column, such as rain.
// The label is the answer the model must predict: here, the harvest.
// Feature selection keeps the features that help predict the label.
// A filter method scores each feature on its own against the label.
// Here the score counts the changes where rain and harvest moved the same way.
// Bossy starts at x = 0. Each tile is 1 change from one season to the next.
int[] rain = {5, 7, 6, 9, 8};
int[] harvest = {10, 14, 11, 18, 20};
for (int i = 1; i < rain.length; i++) {
    int rainChange = rain[i] - rain[i - 1];
    int harvestChange = harvest[i] - harvest[i - 1];
    if (rainChange * harvestChange > 0) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
