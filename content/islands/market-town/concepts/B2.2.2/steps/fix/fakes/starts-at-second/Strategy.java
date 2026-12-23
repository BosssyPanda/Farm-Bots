public class Strategy {
    public int lowest(int[] prices) {
        int lowest = prices[1];
        for (int i = 1; i < prices.length; i++) {
            if (prices[i] < lowest) {
                lowest = prices[i];
            }
        }
        return lowest;
    }
}
