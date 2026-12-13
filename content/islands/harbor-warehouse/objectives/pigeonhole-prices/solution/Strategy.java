import java.util.HashMap;

public class Strategy {
    // Return the bucket a label goes in: add up the character codes of its letters, then take the remainder on dividing by buckets.
    // bucket("AB", 8) is 3, because 65 + 66 = 131 and 131 % 8 is 3.
    public int bucket(String label, int buckets) {
        int sum = 0;
        for (int i = 0; i < label.length(); i++) {
            sum = sum + label.charAt(i);
        }
        return sum % buckets;
    }

    // names[i] costs prices[i]. Return the total price of the order, counting a name each time it is ordered.
    // A name that is not on the list costs 0. orderTotal({"CORN", "BEAN"}, {5, 8}, {"CORN", "KALE", "CORN"}) is 10.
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
