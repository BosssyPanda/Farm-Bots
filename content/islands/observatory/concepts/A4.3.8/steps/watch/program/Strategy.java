// A perceptron is 1 artificial neuron. It takes inputs, such as sensor readings.
// Each input has a weight: how much that input matters. A bias shifts the total.
// The weighted sum adds up each input times its weight.
int[] inputs = {2, 1, 3};
int[] weights = {1, -2, 1};
int bias = -1;
int total = bias;
for (int i = 0; i < inputs.length; i++) {
    total = total + inputs[i] * weights[i];
    drone.watch("total", total);
    drone.moveEast();
}
// The activation function is a step: a total above 0 gives 1, else 0.
if (total > 0) {
    drone.plant(Crop.WHEAT);
}
// An artificial neural network joins many neurons in layers:
// an input layer, hidden layers and an output layer.
// A network with hidden layers is a multi-layer perceptron.
// Training adjusts the weights after each mistake.
