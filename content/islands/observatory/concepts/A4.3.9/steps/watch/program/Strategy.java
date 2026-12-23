// A convolutional neural network spots shapes in images.
// A convolution layer slides a kernel, a small grid of weights, over the data.
// At each position it multiplies the kernel by the cells under it and adds them up.
int[] row = {2, 2, 2, 7, 7};
int[] kernel = {1, -1};
int cells = row.length - kernel.length + 1;
for (int c = 0; c < cells; c++) {
    int sum = 0;
    for (int j = 0; j < kernel.length; j++) {
        sum = sum + row[c + j] * kernel[j];
    }
    drone.watch("cell", sum);
    if (sum != 0) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
// The numbers the kernel makes are the feature map.
