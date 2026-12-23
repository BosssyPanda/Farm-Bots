import java.util.HashSet;
public class Strategy {
    public int stay(int[] barn) {
        HashSet<Integer> loaded = new HashSet<Integer>();
        loaded.add(7);
        HashSet<Integer> left = new HashSet<Integer>();
        for (int i = 0; i < barn.length; i++) {
            if (________ loaded.________(barn[i])) {
                left.________(barn[i]);
            }
        }
        return left.size();
    }
}
