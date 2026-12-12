public class Strategy {
    // Put the prices in order from highest to lowest, and keep each crop with its price:
    // whenever you swap two prices, swap the same two crops.
    // prices.compare(i, j) is positive when stall i's price is higher than stall j's.
    public void rank(Shelf prices, String[] crops) {
        int n = prices.size();
        for (int pass = 0; pass < n - 1; pass++) {
            for (int i = 0; i < n - 1 - pass; i++) {
                if (prices.compare(i, i + 1) < 0) {
                    prices.swap(i, i + 1);
                    String held = crops[i];
                    crops[i] = crops[i + 1];
                    crops[i + 1] = held;
                }
            }
        }
    }
}
