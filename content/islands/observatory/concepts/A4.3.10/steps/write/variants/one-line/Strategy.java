public class Strategy {
    public long error(int[] actual, int[] predicted) {
        long total = 0;
        for (int i = 0; i < actual.length; i++) {
            //<edit>
            total = total + (actual[i] - predicted[i]) * (actual[i] - predicted[i]);
            //</edit>
        }
        return total;
    }
}
