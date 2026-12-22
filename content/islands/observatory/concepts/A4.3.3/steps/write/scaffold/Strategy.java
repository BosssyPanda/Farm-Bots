public class Strategy {
    // Counts the false negatives: plots that really were diseased (1) and the model called healthy (0).
    public int misses(int[] actual, int[] predicted) {
        int fn = 0;
        for (int i = 0; i < actual.length; i++) {
            //<edit>
            // Write the if block here: count plot i when it is a false negative.
            //</edit>
        }
        return fn;
    }
}
