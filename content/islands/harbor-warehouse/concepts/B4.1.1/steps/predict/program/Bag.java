// This Bag keeps a table of counts, not a list of labels.
public class Bag {
    private int[] counts = new int[100];
    // add: put 1 crate with this label in the bag.
    public void add(int label) {
        counts[label] = counts[label] + 1;
    }
    // count: how many crates in the bag carry this label.
    public int count(int label) {
        return counts[label];
    }
}
