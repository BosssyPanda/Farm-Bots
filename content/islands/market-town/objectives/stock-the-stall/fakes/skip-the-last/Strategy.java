public class Strategy {
    public int total(int[] prices) {
        int sum = 0;
        for (int i = 0; i < prices.length - 1; i++) {
            sum = sum + prices[i];
        }
        return sum;
    }

    public int lowest(int[] prices) {
        int lowest = prices[0];
        for (int i = 1; i < prices.length - 1; i++) {
            if (prices[i] < lowest) {
                lowest = prices[i];
            }
        }
        return lowest;
    }

    public int highest(int[] prices) {
        int highest = prices[0];
        for (int i = 1; i < prices.length - 1; i++) {
            if (prices[i] > highest) {
                highest = prices[i];
            }
        }
        return highest;
    }
}
