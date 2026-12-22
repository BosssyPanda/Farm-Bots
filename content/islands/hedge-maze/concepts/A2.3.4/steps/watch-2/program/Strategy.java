int[] cost = {6, 9, 4, 7};
int best = 0;
for (int r = 1; r < cost.length; r++) {
    if (cost[r] < cost[best]) {
        best = r;
    }
}
drone.watch("static cost", cost[0]);
drone.watch("dynamic cost", cost[best]);
drone.plant(Crop.WHEAT);
for (int r = 0; r < best; r++) {
    drone.moveEast();
}
drone.plant(Crop.CORN);
