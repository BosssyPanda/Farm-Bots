public class Strategy {
    // In the next challenge the prices are a Shelf. prices.compare(i, i + 1) > 0 means
    // prices[i] is higher than prices[i + 1], and prices.swap(i, i + 1) is the 3 swap lines.
    // A Shelf has no length: prices.size() is the number of stalls.
    public int[] tidy(int[] prices) {
        int n = prices.length;
        for (int pass = 0; pass < n - 1; pass++) {
            for (int i = 0; i < n - 1 - ________; i++) {
                if (prices[i] > prices[________]) {
                    int temp = prices[i];
                    prices[i] = prices[i + 1];
                    prices[i + 1] = ________;
                }
            }
        }
        return prices;
    }
}
