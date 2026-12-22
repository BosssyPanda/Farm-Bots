int[] holes = {2, 1, 3, 8};
int size = 6;
int found = -1;
for (int i = 0; i < holes.length; i++) {
    if (found == -1 && holes[i] >= size) {
        found = i;
        drone.plant(Crop.WHEAT);
    }
    drone.watch("hole", holes[i]);
    drone.watch("found", found);
    drone.moveEast();
}
