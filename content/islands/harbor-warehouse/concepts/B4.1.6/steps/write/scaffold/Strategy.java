import java.util.HashMap;

public class Strategy {
    public int price(String name) {
        HashMap<String, Integer> table = new HashMap<String, Integer>();
        table.put("CORN", 5);
        table.put("BEAN", 8);
        table.put("KALE", 3);
        int found = 0;
        // get on a name that is not stored returns null. Putting null into the int found crashes the method.
        //<edit>
        // Write the if block here: when table holds name, store its price in found.
        //</edit>
        return found;
    }
}
