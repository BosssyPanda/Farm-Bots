// add must put in exactly 1 crate each time it is called.
public class Bag {
    private int[] counts = new int[100];
    public void add(int label) {
        counts[label] = counts[label] + /*<edit>*/-1/*</edit>*/;
    }
    public int count(int label) {
        return counts[label];
    }
}
