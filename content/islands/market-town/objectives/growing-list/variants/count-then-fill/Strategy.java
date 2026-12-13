public class Strategy {
    // Return the weights that are min or more, in the same order: keepers({40, 12, 55}, 30) is {40, 55}.
    // Return an empty array when nothing passes.
    public int[] keepers(int[] weights, int min) {
        int count = 0;
        for (int i = 0; i < weights.length; i++) {
            if (weights[i] >= min) {
                count++;
            }
        }
        int[] result = new int[count];
        int next = 0;
        for (int i = 0; i < weights.length; i++) {
            if (weights[i] >= min) {
                result[next] = weights[i];
                next++;
            }
        }
        return result;
    }
}
