import java.util.HashSet;

public class Strategy {
    // Return how many different labels are in both lists. A label listed twice counts once.
    // shared({1, 2, 2, 3}, {2, 3, 3, 4}) is 2.
    public int shared(int[] first, int[] second) {
        return 0;
    }

    // Return how many different labels are in at least one of the two lists.
    // either({1, 2, 2, 3}, {2, 3, 3, 4}) is 4.
    public int either(int[] first, int[] second) {
        return 0;
    }

    // Return how many different labels are in first but not in second.
    // onlyFirst({1, 2, 2, 3}, {2, 3, 3, 4}) is 1.
    public int onlyFirst(int[] first, int[] second) {
        return 0;
    }

    // Return true when every label in second is also in first. An empty second list is covered.
    // covers({1, 2, 3}, {3, 3, 1}) is true; covers({1, 2}, {2, 5}) is false.
    public boolean covers(int[] first, int[] second) {
        return false;
    }
}
