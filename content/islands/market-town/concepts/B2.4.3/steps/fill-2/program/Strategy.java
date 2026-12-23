public class Strategy {
    public int[] reverse(int[] prices) {
        for (int i = 0; i < prices.length / ________; i++) {
            int temp = prices[i];
            prices[i] = prices[prices.length - 1 - i];
            prices[prices.length - 1 - i] = ________;
        }
        return prices;
    }
}
