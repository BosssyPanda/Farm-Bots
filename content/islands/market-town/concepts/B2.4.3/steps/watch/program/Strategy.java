// A bubble sort traverses the array and compares each pair of neighbours.
// It swaps them when the left price is higher. One traversal of the array is a pass.
// 2 loops inside each other make about n * n compares. That is O(n squared) time.
// It swaps in place with 1 temp, so it needs only 1 extra spot for any n. That is O(1) space.
// It is simple to write, but slow for a long list.
int[] prices = {5, 2, 9, 4};
int n = prices.length;
for (int pass = 0; pass < n - 1; pass++) {
    // Each pass carries the highest price to the end, so the next pass can stop 1 index earlier.
    for (int i = 0; i < n - 1 - pass; i++) {
        drone.watch("left", prices[i]);
        drone.watch("right", prices[i + 1]);
        if (prices[i] > prices[i + 1]) {
            // temp holds 1 price while the 2 elements swap.
            int temp = prices[i];
            prices[i] = prices[i + 1];
            prices[i + 1] = temp;
            drone.moveEast();
        }
    }
}
drone.watch("first", prices[0]);
