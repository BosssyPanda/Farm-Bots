public class Strategy {
    public int highest(int[] prices) {
        // highest starts as the first price, so the loop starts at slot 1.
        int highest = prices[0];
        for (int i = 1; i < prices.length; i++) {
            //<edit>
            if (prices[i] > highest) {
                highest = i;
            }
            //</edit>
        }
        return highest;
    }
}
