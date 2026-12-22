// An array keeps many values of 1 type in numbered slots.
// int[] means an array of int values. The braces list them.
// Each value is an element. Its slot number is its index.
// Indexes start at 0. An array is static: its length is fixed.
//   index:   0  1  2
//   element: 5  8  3
int[] prices = {5, 8, 3};
// prices[0] = 9; stores 9 in index 0.
// The value changes, but the length stays 3.
// Visiting each element in turn is traversing the array.
for (int i = 0; i < prices.length; i++) {
    drone.watch("i", i);
    drone.watch("price", prices[i]);
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
