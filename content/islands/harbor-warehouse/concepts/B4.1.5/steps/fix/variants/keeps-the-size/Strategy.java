import java.util.HashSet;

public class Strategy {
    public int kinds(int[] morning, int[] evening) {
        HashSet<Integer> all = new HashSet<Integer>();
        for (int i = 0; i < morning.length; i++) {
            all.add(morning[i]);
        }
        for (int i = 0; i < evening.length; i++) {
            all.add(evening[i]);
        }
        int different = all.size();
        return different;
    }
}
