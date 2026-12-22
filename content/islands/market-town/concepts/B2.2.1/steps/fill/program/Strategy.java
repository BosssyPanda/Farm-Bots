import java.util.ArrayList;

public class Strategy {
    public int[] cheap(int[] prices, int limit) {
        ArrayList<Integer> kept = new ArrayList<Integer>();
        for (int i = 0; i < prices.length; i++) {
            if (prices[i] < limit) {
                kept.________(prices[i]);
            }
        }
        int[] result = new int[________];
        for (int i = 0; i < result.length; i++) {
            result[i] = kept.________(i);
        }
        return result;
    }
}
