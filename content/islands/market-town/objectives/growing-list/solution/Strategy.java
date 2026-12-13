import java.util.ArrayList;

public class Strategy {
    // Return the weights that are min or more, in the same order: keepers({40, 12, 55}, 30) is {40, 55}.
    // Return an empty array when nothing passes.
    public int[] keepers(int[] weights, int min) {
        ArrayList<Integer> kept = new ArrayList<Integer>();
        for (int i = 0; i < weights.length; i++) {
            if (weights[i] >= min) {
                kept.add(weights[i]);
            }
        }
        int[] result = new int[kept.size()];
        for (int i = 0; i < result.length; i++) {
            result[i] = kept.get(i);
        }
        return result;
    }
}
