import java.util.HashMap;

public class Strategy {
    public int total() {
        // HashMap is Java's hash table (HashSet is one too, with keys only).
        // A key is stored once: put on a stored key replaces its value.
        // get reads a key's value. containsKey asks if a key is stored.
        HashMap<String, Integer> price = new HashMap<String, Integer>();
        price.put("CORN", 5);
        price.put("BEAN", 8);
        price.put("CORN", 6);
        int sum = 0;
        if (price.containsKey("BEAN")) {
            sum = sum + price.get("BEAN");
        }
        if (price.containsKey("LEEK")) {
            sum = sum + price.get("LEEK");
        }
        return sum + price.get("CORN");
    }
}
