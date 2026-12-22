// Classification gives a new item 1 label from a short list, such as weed or crop.
// Labelled data has a label, a known answer, on every item.
// k-nearest neighbours: the k known items nearest the new one vote.
// Here k is 1. The known seeds have sizes xs. The new seed has size 5.
// The squared distance (a - b) * (a - b) is never negative and needs no square root.
// Bossy starts at x = 0 and walks to the nearest known seed.
// He plants CORN if its label is 1 (crop) and WHEAT if it is 0 (weed).
int[] xs = {1, 4, 8, 9};
int[] labels = {0, 0, 1, 1};
int newSize = 5;
int best = 0;
for (int i = 1; i < xs.length; i++) {
    if ((xs[i] - newSize) * (xs[i] - newSize) < (xs[best] - newSize) * (xs[best] - newSize)) {
        best = i;
    }
}
for (int i = 0; i < xs[best]; i++) {
    drone.moveEast();
}
drone.watch("label", labels[best]);
if (labels[best] == 1) {
    drone.plant(Crop.CORN);
} else {
    drone.plant(Crop.WHEAT);
}
