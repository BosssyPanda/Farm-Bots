int[] prices = {14, 9, 22, 6, 31};
int target = 20;
int index = -1;
for (int i = 0; i < prices.length; i++) {
    drone.watch("price", prices[i]);
    if (prices[i] == target) {
        index = i;
        drone.plant(Crop.CORN);
    }
    drone.moveEast();
}
// index is still -1: no price matched.
drone.watch("index", index);
