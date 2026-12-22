public class Strategy {
    // Binary search on a sorted array. In the next challenge the prices are a Ledger:
    // prices.probe(mid) reads the price at index mid, and prices.size() is the length.
    // Each probe counts, so probe 1 time per turn and keep the price:
    // int price = prices.probe(mid);
    public int find(int[] prices, int target) {
        int low = 0;
        int high = prices.length - 1;
        while (low <= ________) {
            int mid = (low + high) / 2;
            if (prices[mid] == target) {
                return mid;
            }
            if (prices[mid] < target) {
                low = ________;
            } else {
                high = ________;
            }
        }
        return -1;
    }
}
