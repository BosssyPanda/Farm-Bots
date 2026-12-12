public class Strategy {
    // Return the index of target on the board, or -1 if the board does not list it.
    // The prices run from lowest to highest, and no two are the same.
    public int foundIndex(Ledger prices, int target) {
        int low = 0;
        int high = prices.size() - 1;
        int found = -1;
        while (found == -1 && low <= high) {
            int mid = (low + high) / 2;
            int price = prices.probe(mid);
            if (price == target) {
                found = mid;
            } else if (price < target) {
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return found;
    }
}
