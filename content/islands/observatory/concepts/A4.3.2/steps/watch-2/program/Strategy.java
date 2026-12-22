int[] xs = {9, 2, 6, 3};
int[] labels = {1, 0, 1, 0};
int newSize = 7;
int best = 0;
for (int i = 1; i < xs.length; i++) {
    if (Math.abs(xs[i] - newSize) < Math.abs(xs[best] - newSize)) {
        best = i;
    }
}
for (int i = 0; i < xs[best]; i++) {
    drone.moveEast();
}
if (labels[best] == 1) {
    drone.plant(Crop.CORN);
}
