import java.util.HashSet;

public class Strategy {
    public int kinds(int[] labels) {
        HashSet<Integer> set = new HashSet<Integer>();
        for (int i = 0; i < labels.length; i++) {
            set.add(labels[i]);
        }
        return set.size();
    }
}
