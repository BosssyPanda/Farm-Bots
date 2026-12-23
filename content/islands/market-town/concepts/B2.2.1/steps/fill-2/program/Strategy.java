import java.util.ArrayList;

public class Strategy {
    public int next(int[] prices) {
        ArrayList<Integer> list = new ArrayList<Integer>();
        for (int i = 0; i < prices.length; i++) {
            list.add(prices[i]);
        }
        list.________(list.________() - 1);
        return list.get(list.size() - 1);
    }
}
