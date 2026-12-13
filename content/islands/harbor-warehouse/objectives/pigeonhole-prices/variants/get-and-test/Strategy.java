import java.util.HashMap;

public class Strategy {
    public int bucket(String label, int buckets) {
        int sum = 0;
        int i = 0;
        while (i < label.length()) {
            sum = sum + (int) label.charAt(i);
            i = i + 1;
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
            Integer price = map.get(order[i]);
            if (price != null) {
                total = total + price;
            }
        }
        return total;
    }
}
