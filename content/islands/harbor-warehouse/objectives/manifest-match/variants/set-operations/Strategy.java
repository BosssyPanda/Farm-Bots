import java.util.HashSet;

public class Strategy {
    // A new set holding each label once. Each operation below copies it with new HashSet<Integer>(...) before changing the copy.
    public HashSet<Integer> toSet(int[] labels) {
        HashSet<Integer> set = new HashSet<Integer>();
        for (int i = 0; i < labels.length; i++) {
            set.add(labels[i]);
        }
        return set;
    }

    public int shared(int[] first, int[] second) {
        HashSet<Integer> both = new HashSet<Integer>(toSet(first));
        both.retainAll(toSet(second));
        return both.size();
    }

    public int either(int[] first, int[] second) {
        HashSet<Integer> all = new HashSet<Integer>(toSet(first));
        all.addAll(toSet(second));
        return all.size();
    }

    public int onlyFirst(int[] first, int[] second) {
        HashSet<Integer> left = new HashSet<Integer>(toSet(first));
        left.removeAll(toSet(second));
        return left.size();
    }

    public boolean covers(int[] first, int[] second) {
        return toSet(first).containsAll(toSet(second));
    }
}
