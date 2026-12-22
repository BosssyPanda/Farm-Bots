public class Strategy {
    public long error(int[] actual, int[] predicted) {
        long total = 0;
        for (int i = 0; i < actual.length; i++) {
            //<edit>
            int miss = actual[i] - predicted[i];
            total = total + miss * miss;
            //</edit>
        }
        return total;
    }
}
