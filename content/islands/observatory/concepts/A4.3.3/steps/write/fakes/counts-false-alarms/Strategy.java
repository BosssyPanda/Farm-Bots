public class Strategy {
    // Counts the false negatives: plots that really were diseased (1) and the model called healthy (0).
    public int misses(int[] actual, int[] predicted) {
        int fn = 0;
        for (int i = 0; i < actual.length; i++) {
            //<edit>
            if (actual[i] == 0 && predicted[i] == 1) {
                fn++;
            }
            //</edit>
        }
        return fn;
    }
}
