// A fully connected layer at the end of the network uses the feature map to decide.
// Training lowers the loss function: a number for how wrong the network is.
int[] row = {3, 3, 9, 3, 3, 9, 3};
int[] kernel = {-1, 2, -1};
int cells = row.length - kernel.length + 1;
for (int c = 0; c < cells; c++) {
    int sum = 0;
    for (int j = 0; j < kernel.length; j++) {
        sum = sum + row[c + j] * kernel[j];
    }
    drone.watch("cell", sum);
    if (sum > 0) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
