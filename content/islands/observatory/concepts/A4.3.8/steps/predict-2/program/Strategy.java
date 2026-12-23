int[] a = {1, 1, 0, 2};
int[] b = {0, 1, 1, 1};
int bias = -1;
int fires = 0;
for (int i = 0; i < a.length; i++) {
    int total = bias + 2 * a[i] - 3 * b[i];
    if (total > 0) {
        fires++;
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
drone.watch("fires", fires);
