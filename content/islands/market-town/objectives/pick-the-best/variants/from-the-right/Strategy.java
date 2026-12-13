public class Strategy {
    // Put the prices in order from highest to lowest, and keep each crop with its price:
    // whenever you swap two prices, swap the same two crops.
    // prices.compare(i, j) is positive when stall i's price is higher than stall j's.
    public void rank(Shelf prices, String[] crops) {
        for (int place = prices.size() - 1; place > 0; place--) {
            int lowest = 0;
            for (int i = 1; i <= place; i++) {
                if (prices.compare(i, lowest) < 0) {
                    lowest = i;
                }
            }
            if (lowest != place) {
                prices.swap(lowest, place);
                String held = crops[lowest];
                crops[lowest] = crops[place];
                crops[place] = held;
            }
        }
    }
}
