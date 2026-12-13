import java.util.ArrayList;

public class Strategy {
    public int[] keepers(int[] weights, int min) {
        ArrayList<Integer> kept = new ArrayList<Integer>();
        for (int i = 0; i < weights.length; i++) {
            if (weights[i] >= min) {
                kept.add(weights[i]);
            }
        }
        int[] result = new int[kept.size()];
        for (int i = 0; i < kept.size(); i++) {
            result[i] = kept.get(i);
        }
        return result;
    }
}
