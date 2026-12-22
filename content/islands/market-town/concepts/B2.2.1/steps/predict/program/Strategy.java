import java.util.ArrayList;

public class Strategy {
    public int check() {
        ArrayList<Integer> prices = new ArrayList<Integer>();
        prices.add(8);
        prices.add(3);
        prices.add(5);
        // remove(1) deletes the element at index 1. Later elements move 1 index left.
        prices.remove(1);
        // set(0, 9) replaces the element at index 0 with 9.
        prices.set(0, 9);
        // get(1) reads the element at index 1.
        return prices.get(1);
    }
}
