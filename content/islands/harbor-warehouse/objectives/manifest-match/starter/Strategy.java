import java.util.HashSet;

public class Strategy {
    // Return how many different labels are in both lists. A label listed twice counts once.
    // shared({1, 2, 2, 3}, {2, 3, 3, 4}) is 2.
    public int shared(int[] first, int[] second) {
        HashSet<Integer> firstSet = new HashSet<Integer>();
        for (int i = 0; i < first.length; i++) {
            firstSet.add(first[i]);
        }
        HashSet<Integer> both = new HashSet<Integer>();
        for (int i = 0; i < second.length; i++) {
            if (firstSet.contains(second[i])) {
                both.add(second[i]);
            }
        }
        return both.size();
    }

    // Return how many different labels are in at least one of the two lists.
    // either({1, 2, 2, 3}, {2, 3, 3, 4}) is 4.
    public int either(int[] first, int[] second) {
        HashSet<Integer> all = new HashSet<Integer>();
        for (int i = 0; i < first.length; i++) {
            all.add(first[i]);
        }
        for (int i = 0; i < second.length; i++) {
            all.add(second[i]);
        }
        return all.size();
    }

    // Return how many different labels are in first but not in second.
    // onlyFirst({1, 2, 2, 3}, {2, 3, 3, 4}) is 1.
    // The other 3 methods are written for you. You write the end of onlyFirst.
    public int onlyFirst(int[] first, int[] second) {
        HashSet<Integer> secondSet = new HashSet<Integer>();
        for (int i = 0; i < second.length; i++) {
            secondSet.add(second[i]);
        }
        // Write here, in place of the line return 0;, in this order:
        // 1. make a new HashSet<Integer> called left
        // 2. for each label of first, add it to left when secondSet does not contain it
        // 3. return left.size()
        return 0;
    }

    // Return true when every label in second is also in first. An empty second list is covered.
    // covers({1, 2, 3}, {3, 3, 1}) is true; covers({1, 2}, {2, 5}) is false.
    public boolean covers(int[] first, int[] second) {
        HashSet<Integer> firstSet = new HashSet<Integer>();
        for (int i = 0; i < first.length; i++) {
            firstSet.add(first[i]);
        }
        for (int i = 0; i < second.length; i++) {
            if (!firstSet.contains(second[i])) {
                return false;
            }
        }
        return true;
    }
}
