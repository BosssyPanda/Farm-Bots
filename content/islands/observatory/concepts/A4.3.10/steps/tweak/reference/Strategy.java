public class Strategy {
    public long error(int[] actual, int[] predicted) {
        long total = 0;
        for (int i = 0; i < actual.length; i++) {
            int miss = actual[i] - predicted[i];
            total = total + miss /*<edit>*/*/*</edit>*/ miss;
        }
        return total;
    }
}
