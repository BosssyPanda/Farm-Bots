import java.util.ArrayList;

public class Strategy {
    public int[] doubled(int[] prices) {
        ArrayList<Integer> list = new ArrayList<Integer>();
        for (int i = 0; i < prices.length; i++) {
            list.add(prices[i]);
        }
        for (int i = 0; i < list.size(); i++) {
            //<edit>
            // Write 1 line: set the element at index i to twice its value.
            //</edit>
        }
        int[] result = new int[list.size()];
        for (int i = 0; i < result.length; i++) {
            result[i] = list.get(i);
        }
        return result;
    }
}
