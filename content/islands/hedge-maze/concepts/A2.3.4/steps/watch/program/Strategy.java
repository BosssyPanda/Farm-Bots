// 4 routes stand on tiles 0 to 3. cost[r] is how slow route r is. up[r] is 1 when it works.
// Static routing always uses route 1. Dynamic routing picks the cheapest route that works.
int[] cost = {7, 4, 9, 6};
int[] up = {1, 0, 1, 1};
int fixed = 1;
int best = -1;
for (int r = 0; r < cost.length; r++) {
    if (up[r] == 1 && (best == -1 || cost[r] < cost[best])) {
        best = r;
    }
}
drone.watch("static route works", up[fixed]);
drone.watch("static entries", cost.length * (cost.length - 1));
for (int r = 0; r < cost.length; r++) {
    if (r == best) {
        drone.watch("dynamic cost", cost[r]);
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
