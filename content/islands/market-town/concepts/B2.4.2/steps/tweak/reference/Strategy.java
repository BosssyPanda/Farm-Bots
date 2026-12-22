public class Strategy {
    public int find(int[] prices, int target) {
        for (int i = 0; i < prices.length; i++) {
            if (prices[i] == target) {
                return i;
            }
        }
        return /*<edit>*/-1/*</edit>*/;
    }
}
