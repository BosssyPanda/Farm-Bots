import java.util.HashSet;

public class Strategy {
    // The difference of 2 sets: the values in the first set that are not in the second.
    public int arrivals(int[] yesterday, int[] today) {
        HashSet<Integer> before = new HashSet<Integer>();
        for (int i = 0; i < yesterday.length; i++) {
            before.add(yesterday[i]);
        }
        HashSet<Integer> fresh = new HashSet<Integer>();
        for (int i = 0; i < today.length; i++) {
            if (!/*<edit>*/yesterday/*</edit>*/.contains(today[i])) {
                fresh.add(today[i]);
            }
        }
        return fresh.size();
    }
}
