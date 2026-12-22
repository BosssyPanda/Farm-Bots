public class Strategy {
    // Each part is copied to its own stretch of the new list, found by adding the lengths before it.
    public int[] load(int[] history, int[] dollars, int[] cents) {
        int[] result = new int[history.length + dollars.length + cents.length];
        for (int i = 0; i < history.length; i++) {
            result[i] = history[i];
        }
        for (int i = 0; i < dollars.length; i++) {
            result[history.length + i] = dollars[i];
        }
        for (int i = 0; i < cents.length; i++) {
            result[history.length + dollars.length + i] = cents[i] / 100;
        }
        return result;
    }

    public int[] runningTotal(int[] history) {
        int[] totals = new int[history.length];
        for (int i = 0; i < history.length; i++) {
            totals[i] = history[i];
            if (i > 0) {
                totals[i] = totals[i] + totals[i - 1];
            }
        }
        return totals;
    }
}
