int[] routeLength = {5, 2, 4, 1};
for (int time = 1; time <= 5; time++) {
    for (int p = 0; p < routeLength.length; p++) {
        // A packet arrives when its route is as long as the time.
        if (routeLength[p] == time) {
            drone.watch("packet arrives", p);
            drone.plant(Crop.WHEAT);
        }
    }
    drone.moveEast();
}
