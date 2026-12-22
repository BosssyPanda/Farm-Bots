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
// The results are the feature map. The stride is how far the kernel moves: 1 here.
// Pooling shrinks a map. Max pooling keeps the strongest value of each block.
// Fully connected layers at the end decide. Training lowers the loss function: a number for how wrong it is.
