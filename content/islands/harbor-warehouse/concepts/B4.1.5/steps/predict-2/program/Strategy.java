import java.util.HashSet;
public class Strategy {
    public int repeats(int[] labels) {
        HashSet<Integer> seen = new HashSet<Integer>();
        int count = 0;
        for (int i = 0; i < labels.length; i++) {
            if (seen.contains(labels[i])) {
                count = count + 1;
            }
            seen.add(labels[i]);
        }
        return count;
    }
}
