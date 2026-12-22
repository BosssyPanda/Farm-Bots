import java.util.HashSet;

public class Strategy {
    public int matches(int[] morning, int[] evening) {
        HashSet<Integer> early = new HashSet<Integer>();
        for (int i = 0; i < morning.length; i++) {
            early.add(morning[i]);
        }
        HashSet<Integer> both = new HashSet<Integer>();
        for (int i = 0; i < evening.length; i++) {
            if (early.________(evening[i])) {
                both.________(evening[i]);
            }
        }
        return both.________();
    }
}
