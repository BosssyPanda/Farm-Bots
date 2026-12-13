// Build a bag of crates. Choose how to store the crates: add your own private variables.
public class CrateBag {
    // Put one crate with this label in the bag.
    public void add(int label) {
    }

    // Take ONE crate with this label out of the bag; return true if there was one, false if not.
    // On an empty bag, remove(5) is false.
    public boolean remove(int label) {
        return false;
    }

    // Return how many crates in the bag carry this label. After add(5) twice, count(5) is 2.
    public int count(int label) {
        return 0;
    }

    // Return how many crates are in the bag. A new bag has size 0.
    public int size() {
        return 0;
    }
}
