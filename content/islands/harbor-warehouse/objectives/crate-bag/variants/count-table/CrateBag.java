// A bag of crates, kept as a table with one counter for each label. No list at all.
public class CrateBag {
    private int[] counts = new int[100];
    private int total;

    // Put one crate with this label in the bag.
    public void add(int label) {
        counts[label] = counts[label] + 1;
        total = total + 1;
    }

    // Take ONE crate with this label out of the bag; return true if there was one, false if not.
    // On an empty bag, remove(5) is false.
    public boolean remove(int label) {
        if (counts[label] > 0) {
            counts[label] = counts[label] - 1;
            total = total - 1;
            return true;
        }
        return false;
    }

    // Return how many crates in the bag carry this label. After add(5) twice, count(5) is 2.
    public int count(int label) {
        return counts[label];
    }

    // Return how many crates are in the bag. A new bag has size 0.
    public int size() {
        return total;
    }
}
