public class Strategy {
    // Return a new list: the old history, then every dollars value, then each cents value in whole dollars.
    // The old history must stay as it was. For {5, 7}, {3} and {450, 99} the answer is {5, 7, 3, 4, 0}.
    public int[] load(int[] history, int[] dollars, int[] cents) {
        int[] result = new int[history.length + dollars.length + cents.length];
        int next = 0;
        for (int i = 0; i < history.length; i++) {
            result[next] = history[i];
            next++;
        }
        for (int i = 0; i < dollars.length; i++) {
            result[next] = dollars[i];
            next++;
        }
        for (int i = 0; i < cents.length; i++) {
            result[next] = cents[i] / 100;
            next++;
        }
        return result;
    }

    // Return a list as long as the history. Place i holds the total of places 0 up to i. The history must stay as it was.
    // For {5, 7, 3} the answer is {5, 12, 15}.
    public int[] runningTotal(int[] history) {
        int[] totals = new int[history.length];
        int sum = 0;
        for (int i = 0; i < history.length; i++) {
            sum = sum + history[i];
            totals[i] = sum;
        }
        return totals;
    }
}
