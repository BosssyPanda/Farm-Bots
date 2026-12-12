public class Strategy {
    // Put the prices in order from lowest to highest.
    // prices.compare(i, j) is positive when stall i's price is higher than stall j's,
    // and prices.swap(i, j) swaps them. Swap only neighbours: stall i and stall i + 1.
    public void tidy(Shelf prices) {
        int n = prices.size();
        for (int place = 0; place < n - 1; place++) {
            int lowest = place;
            for (int i = place + 1; i < n; i++) {
                if (prices.compare(i, lowest) < 0) {
                    lowest = i;
                }
            }
            if (lowest != place) {
                prices.swap(place, lowest);
            }
        }
    }
}
