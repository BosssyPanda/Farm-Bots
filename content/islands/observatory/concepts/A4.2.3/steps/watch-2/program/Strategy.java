int cells = 8;
// points[i] is the cell that data point i falls into.
int[] points = {5, 2, 5, 0, 2, 5};
int[] count = new int[cells];
for (int i = 0; i < points.length; i++) {
    count[points[i]]++;
}
for (int c = 0; c < cells; c++) {
    drone.watch("inCell", count[c]);
    if (count[c] > 0) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
