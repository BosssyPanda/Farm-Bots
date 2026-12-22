// A cache with 2 slots keeps copies of addresses. A miss replaces the oldest copy.
// 0 means an empty slot. A hit finds the address in a slot.
int[] requests = {1, 2, 1, 2, 3, 1};
int[] cache = new int[2];
int next = 0;
int hits = 0;
for (int i = 0; i < requests.length; i++) {
    boolean found = false;
    for (int slot = 0; slot < cache.length; slot++) {
        if (cache[slot] == requests[i]) {
            found = true;
        }
    }
    if (found) {
        hits++;
        drone.plant(Crop.WHEAT);
    } else {
        cache[next] = requests[i];
        next = (next + 1) % cache.length;
    }
    drone.watch("hits", hits);
    drone.moveEast();
}
