public class Strategy {
    // steps is the number of bands each feature is cut into.
    // A space with that many features has steps to the power features cells.
    public int cells(int steps, int features) {
        int cells = 1;
        for (int i = 0; i < features; i++) {
            cells = cells * steps;
        }
        return cells;
    }
}
