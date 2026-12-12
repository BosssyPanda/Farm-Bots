public class Strategy {
    // Return the index of target on the board, or -1 if the board does not list it.
    // The prices run from lowest to highest, and no two are the same.
    // This reads every price in turn: the answers are right, but it makes too many probes.
    public int foundIndex(Ledger prices, int target) {
        for (int i = 0; i < prices.size(); i++) {
            if (prices.probe(i) == target) {
                return i;
            }
        }
        return -1;
    }
}
