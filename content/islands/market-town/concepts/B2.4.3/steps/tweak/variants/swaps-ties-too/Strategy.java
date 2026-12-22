public class Strategy {
    public int[] tidy(int[] prices) {
        int n = prices.length;
        for (int pass = 0; pass < n - 1; pass++) {
            for (int i = 0; i < n - 1 - pass; i++) {
                if (prices[i] /*<edit>*/>=/*</edit>*/ prices[i + 1]) {
                    int temp = prices[i];
                    prices[i] = prices[i + 1];
                    prices[i + 1] = temp;
                }
            }
        }
        return prices;
    }
}
