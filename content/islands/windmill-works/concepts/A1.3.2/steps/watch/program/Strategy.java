// Memory management is 1 duty of the operating system (OS).
// holes[i] is the size of free hole i in memory.
// First fit: the program goes into the first hole that is big enough.
// Other duties are files, devices, scheduling, security and accounting.
// found is -1 until a hole fits.
int[] holes = {3, 9, 5};
int size = 4;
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
