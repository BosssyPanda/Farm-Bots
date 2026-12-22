int[] requests = {1, 2, 3, 1, 2, 3};
int[] cache = new int[2];
int next = 0;
for (int i = 0; i < requests.length; i++) {
    if (cache[0] == requests[i] || cache[1] == requests[i]) {
        drone.plant(Crop.WHEAT);
    } else {
        cache[next] = requests[i];
        next = (next + 1) % cache.length;
        drone.plant(Crop.CARROT);
    }
    drone.watch("cache", cache[0] + " " + cache[1]);
    drone.moveEast();
}
