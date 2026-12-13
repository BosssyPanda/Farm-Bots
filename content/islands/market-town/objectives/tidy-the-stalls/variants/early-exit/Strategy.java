public class Strategy {
    // Put the prices in order from lowest to highest.
    // prices.compare(i, j) is positive when stall i's price is higher than stall j's,
    // and prices.swap(i, j) swaps them. Swap only neighbours: stall i and stall i + 1.
    public void tidy(Shelf prices) {
        int end = prices.size() - 1;
        boolean swapped = true;
        while (swapped) {
            swapped = false;
            for (int i = 0; i < end; i++) {
                if (prices.compare(i, i + 1) > 0) {
                    prices.swap(i, i + 1);
                    swapped = true;
                }
            }
            end--;
        }
    }
}
