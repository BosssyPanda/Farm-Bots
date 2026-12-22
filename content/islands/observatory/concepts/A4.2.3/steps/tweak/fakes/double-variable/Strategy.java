public class Strategy {
    // An int holds at most 2147483647. A bigger result overflows and gives a wrong number.
    // 10 bands and 11 features make 100000000000 cells.
    public long gridCells(int steps, int features) {
        /*<edit>*/double/*</edit>*/ cells = 1;
        for (int i = 0; i < features; i++) {
            cells = cells * steps;
        }
        return cells;
    }
}
