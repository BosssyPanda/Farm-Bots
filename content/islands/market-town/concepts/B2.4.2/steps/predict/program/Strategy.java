public class Strategy {
    // A binary search needs a sorted array: the prices run from lowest to highest.
    // For an unsorted array, use a linear search, or sort the array first.
    // It checks the middle element, then drops the half that cannot hold the target.
    // If the middle price is below the target, drop the left half. If it is above, drop the right half.
    // low and high are the first and last index still in play. mid is the middle index.
    // Each check drops half of what is left, so it needs far fewer checks than a linear search.
    public int find(int[] prices, int target) {
        int low = 0;
        int high = prices.length - 1;
        while (low <= high) {
            int mid = (low + high) / 2;
            if (prices[mid] == target) {
                return mid;
            }
            if (prices[mid] < target) {
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return -1;
    }
}
