public class Strategy {
    // Put the prices in order from lowest to highest.
    // prices.compare(i, j) is positive when stall i's price is higher than stall j's,
    // and prices.swap(i, j) swaps them. Swap only neighbours: stall i and stall i + 1.
    public void tidy(Shelf prices) {
        int n = prices.size();
        for (int pass = 0; pass < n - 1; pass++) {
            for (int i = 0; i < n - 1 - pass; i++) {
                if (prices.compare(i, i + 1) >= 0) {
                    prices.swap(i, i + 1);
                }
            }
        }
    }
}
