int[] inputs = {2, 3, 1};
int[] weights = {2, -1, -3};
int bias = 4;
int total = bias;
for (int i = 0; i < inputs.length; i++) {
    total = total + inputs[i] * weights[i];
}
drone.watch("total", total);
