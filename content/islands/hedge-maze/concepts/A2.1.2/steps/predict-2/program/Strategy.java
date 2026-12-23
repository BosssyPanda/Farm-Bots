public class Strategy {
    public int afterFailure(int[] capacity, int failed) {
        int total = 0;
        for (int i = 0; i < capacity.length; i++) {
            if (i != failed) {
                total = total + capacity[i];
            }
        }
        return total;
    }
}
