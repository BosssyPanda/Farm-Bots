int[] inputs = {3, 1, 2, 2};
int[] weights = {1, 2, -3, 1};
int bias = -2;
int total = bias;
for (int i = 0; i < inputs.length; i++) {
    total = total + inputs[i] * weights[i];
    drone.watch("total", total);
    drone.moveEast();
}
if (total > 0) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.PUMPKIN);
}
