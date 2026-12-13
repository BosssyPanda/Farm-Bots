import java.util.ArrayList;

// A bag of crates, kept as a list of labels.
public class CrateBag {
    private ArrayList<Integer> crates = new ArrayList<Integer>();

    // Put one crate with this label in the bag.
    public void add(int label) {
        crates.add(label);
    }

    // Take ONE crate with this label out of the bag; return true if there was one, false if not.
    // On an empty bag, remove(5) is false.
    public boolean remove(int label) {
        // crates.remove(label) with an int would remove by position, so find the position first.
        int index = crates.indexOf(label);
        if (index == -1) {
            return false;
        }
        crates.remove(index);
        return true;
    }

    // Return how many crates in the bag carry this label. After add(5) twice, count(5) is 2.
    public int count(int label) {
        int found = 0;
        for (int i = 0; i < crates.size(); i++) {
            if (crates.get(i) == label) {
                found = found + 1;
            }
        }
        return found;
    }

    // Return how many crates are in the bag. A new bag has size 0.
    public int size() {
        return crates.size();
    }
}
