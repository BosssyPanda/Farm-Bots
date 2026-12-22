public class Strategy {
    // toDollars drops the leftover cents: 250 cents is 2 dollars.
    public int toDollars(int cents) {
        return cents / 100;
    }

    // appendRecord returns a new history 1 value longer. The old history stays as it was.
    public int[] appendRecord(int[] history, int dollars) {
        int[] longer = new int[history.length + 1];
        for (int i = 0; i < history.length; i++) {
            longer[i] = history[i];
        }
        longer[history.length] = dollars;
        return longer;
    }

    // lastStored loads 1 shop's cents and returns the last value of the new history.
    public int lastStored(int[] history, int cents) {
        int[] after = appendRecord(history, toDollars(cents));
        return after[after.length - 1];
    }
}
