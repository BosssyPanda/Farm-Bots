import java.util.ArrayList;
public class Bag {
    // The data structure inside: an ArrayList. add(x) puts x last, get(i) reads the element at index i.
    private ArrayList<Integer> crates = new ArrayList<Integer>();
    public void add(int label) {
        crates.add(label);
    }
    public int size() {
        return crates.size();
    }
}
