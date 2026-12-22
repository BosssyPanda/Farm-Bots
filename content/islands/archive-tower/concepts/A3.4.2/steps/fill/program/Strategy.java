public class Strategy {
    // appendRecord returns a new history 1 value longer. The old history stays as it was.
    public int[] appendRecord(int[] history, int dollars) {
        int[] longer = new int[history.length + ________];
        for (int i = 0; i < history.length; i++) {
            longer[i] = ________;
        }
        longer[history.length] = ________;
        return longer;
    }
}
