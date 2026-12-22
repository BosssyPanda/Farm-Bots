// A selection sort finds the smallest price in the unsorted part of the array,
// then swaps it into the first index of that part. This code does the first pass only.
// A selection sort is O(n squared) time and O(1) space too. It makes at most n - 1 swaps.
// A bubble sort may swap far more often.
int[] prices = {7, 4, 9, 2, 6};
int smallest = 0;
for (int i = 1; i < prices.length; i++) {
    if (prices[i] < prices[smallest]) {
        smallest = i;
    }
}
int temp = prices[0];
prices[0] = prices[smallest];
prices[smallest] = temp;
drone.watch("answer", prices[3]);
