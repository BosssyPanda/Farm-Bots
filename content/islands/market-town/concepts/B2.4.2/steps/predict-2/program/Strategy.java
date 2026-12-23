public class Strategy {
    public int steps(int[] prices, int target) {
        int count = 0;
        for (int i = 0; i < prices.length; i++) {
            count = count + 1;
            if (prices[i] == target) {
                return count;
            }
        }
        return count;
    }
}
