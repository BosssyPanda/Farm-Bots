import java.util.HashSet;

public class Strategy {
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

    public int onlyFirst(int[] first, int[] second) {
        HashSet<Integer> secondSet = new HashSet<Integer>();
        for (int i = 0; i < second.length; i++) {
            secondSet.add(second[i]);
        }
        HashSet<Integer> only = new HashSet<Integer>();
        for (int i = 0; i < first.length; i++) {
            if (!secondSet.contains(first[i])) {
                only.add(first[i]);
            }
        }
        return only.size();
    }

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
