public class Strategy {
    // Put the prices in order from highest to lowest, and keep each crop with its price:
    // whenever you swap two prices, swap the same two crops.
    // prices.compare(i, j) is positive when stall i's price is higher than stall j's.
    // Swap at most once per place: the game counts swaps.
    public void rank(Shelf prices, String[] crops) {
        int n = prices.size();
        for (int place = 0; place < n - 1; place++) {
            int best = place;
            for (int i = place + 1; i < n; i++) {
                if (prices.compare(i, best) > 0) {
                    best = i;
                }
            }
            if (best != place) {
                prices.swap(place, best);
                String held = crops[place];
                crops[place] = crops[best];
                crops[best] = held;
            }
        }
    }
}
