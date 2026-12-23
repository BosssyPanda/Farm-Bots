public class Strategy {
    public int[] append(int[] history, int value) {
        int[] longer = new int[history.length + 1];
        for (int i = 0; i < history.length; i++) {
            longer[i] = history[i];
        }
        longer[history.length] = value;
        return longer;
    }
    public int oldSize(int[] history) {
        append(history, 8);
        return history.length;
    }
}
