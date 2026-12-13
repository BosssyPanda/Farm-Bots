import java.util.HashMap;

public class Strategy {
    public int bucket(String label, int buckets) {
        int sum = 0;
        for (int i = 0; i < label.length(); i++) {
            sum = sum + label.charAt(i);
        }
        return sum % buckets;
    }

    public int orderTotal(String[] names, int[] prices, String[] order) {
        HashMap<String, Integer> map = new HashMap<String, Integer>();
        for (int i = 0; i < names.length; i++) {
            map.put(names[i], prices[i]);
        }
        int total = 0;
        for (int i = 0; i < order.length; i++) {
            if (map.containsKey(order[i])) {
                total = total + map.get(order[i]);
            }
        }
        return total;
    }
}
