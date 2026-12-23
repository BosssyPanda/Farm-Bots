import java.util.HashMap;
public class Strategy {
    public int total(int[] labels) {
        HashMap<Integer, Integer> stock = new HashMap<Integer, Integer>();
        for (int i = 0; i < labels.length; i++) {
            if (stock.containsKey(labels[i])) {
                stock.put(labels[i], stock.get(labels[i]) + 1);
            } else {
                stock.put(labels[i], 1);
            }
        }
        return stock.get(5) * 10 + stock.get(8);
    }
}
