public class Strategy {
    public int[] selection(int[] prices) {
        for (int start = 0; start < prices.length - 1; start++) {
            int smallest = start;
            for (int i = start + 1; i < prices.length; i++) {
                //<edit>
                if (prices[i] < prices[smallest]) {
                    smallest = i;
                }
                //</edit>
            }
            int temp = prices[start];
            prices[start] = prices[smallest];
            prices[smallest] = temp;
        }
        return prices;
    }
}
