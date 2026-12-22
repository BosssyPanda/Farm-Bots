public class Strategy {
    public int[] selection(int[] prices) {
        for (int start = 0; start < prices.length - 1; start++) {
            int smallest = start;
            for (int i = start + 1; i < prices.length; i++) {
                //<edit>
                // Write the if block: when prices[i] is lower than prices[smallest], remember i.
                //</edit>
            }
            int temp = prices[start];
            prices[start] = prices[smallest];
            prices[smallest] = temp;
        }
        return prices;
    }
}
