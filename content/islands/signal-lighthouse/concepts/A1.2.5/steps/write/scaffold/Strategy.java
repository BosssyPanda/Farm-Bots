public class Strategy {
    // Codes: 0 is AND, 1 is OR, 2 is NOT. Wire 0 is A and wire 1 is B. Row i makes wire 2 + i.
    public int[][] circuit(int target) {
        if (target == 0) {
            return new int[][] {{0, 0, 1}, {2, 2, 0}};
        }
        //<edit>
        // Write 1 line: return the list for NOR (target 1).
        //</edit>
    }
}
