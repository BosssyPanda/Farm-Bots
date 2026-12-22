import java.util.HashSet;

public class Strategy {
    public boolean covered(int[] stock, int[] order) {
        HashSet<Integer> held = new HashSet<Integer>();
        for (int i = 0; i < stock.length; i++) {
            held.add(stock[i]);
        }
        for (int i = 0; i < order.length; i++) {
            //<edit>
            // Write the if block here: return false when held lacks order[i].
            //</edit>
        }
        return true;
    }
}
