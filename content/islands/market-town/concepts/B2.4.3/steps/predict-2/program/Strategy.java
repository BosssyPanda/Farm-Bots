int[] prices = {7, 3, 8, 2, 6};
for (int i = 0; i < prices.length - 1; i++) {
    if (prices[i] > prices[i + 1]) {
        int temp = prices[i];
        prices[i] = prices[i + 1];
        prices[i + 1] = temp;
        drone.moveEast();
    }
}
drone.watch("middle", prices[2]);
