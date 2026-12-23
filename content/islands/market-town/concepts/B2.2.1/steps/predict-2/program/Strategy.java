import java.util.ArrayList;

public class Strategy {
    public int check() {
        ArrayList<Integer> orders = new ArrayList<Integer>();
        for (int i = 0; i < 5; i++) {
            orders.add(i * 3);
        }
        orders.remove(2);
        orders.remove(2);
        return orders.get(2) + orders.size();
    }
}
