public class Strategy {
    public int outOfOrder(int[] sequence) {
        int late = 0;
        for (int i = 1; i < sequence.length; i++) {
            if (sequence[i] < sequence[i - 1]) {
                late++;
            }
        }
        return late;
    }
}
