int[] prices = {8, 6, 3, 1};
for (int pass = 0; pass < prices.length - 1; pass++) {
    for (int i = 0; i < prices.length - 1 - pass; i++) {
        drone.watch("left", prices[i]);
        // The list runs from highest to lowest, so the test is true every time.
        if (prices[i] > prices[i + 1]) {
            int temp = prices[i];
            prices[i] = prices[i + 1];
            prices[i + 1] = temp;
            drone.moveEast();
        }
    }
}
drone.watch("first", prices[0]);
