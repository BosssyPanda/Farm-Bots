int[] actual = {10, 20, 30, 40};
int[] predicted = {13, 18, 30, 44};
int total = 0;
for (int i = 0; i < actual.length; i++) {
    int miss = actual[i] - predicted[i];
    total = total + miss * miss;
}
drone.watch("total", total);
