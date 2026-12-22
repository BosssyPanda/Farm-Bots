// A drive has room for 9 GB. A file is saved when it still fits, else it is skipped.
// Bossy plants wheat on the tile of each saved file and moves east after every file.
int[] sizes = {5, 2, 6, 1, 3};
int capacity = 9;
int used = 0;
for (int i = 0; i < sizes.length; i++) {
    if (used + sizes[i] <= capacity) {
        used = used + sizes[i];
        drone.plant(Crop.WHEAT);
    }
    drone.watch("used", used);
    drone.moveEast();
}
