public class Strategy {
    // Return a wiring list for the target circuit. Wire 0 is input A and wire 1 is input B.
    // Row i is one gate {code, in1, in2} (0 AND, 1 OR, 2 NOT) and its output is wire 2 + i.
    // A NOT gate reads only in1; write 0 for in2. The last row is the output. 1 to 6 rows.
    // Targets: 0 NAND, 1 NOR, 2 XOR, 3 XNOR, 4 A and (not B), 5 (not A) or B.
    // Example: NAND is {{0, 0, 1}, {2, 2, 0}}.
    public int[][] circuit(int target) {
        if (target == 0) {
            return new int[][] {{2, 0, 0}, {2, 1, 0}, {1, 2, 3}};
        }
        if (target == 1) {
            return new int[][] {{2, 0, 0}, {2, 1, 0}, {0, 2, 3}};
        }
        if (target == 2) {
            return new int[][] {{2, 0, 0}, {2, 1, 0}, {0, 0, 3}, {0, 2, 1}, {1, 4, 5}};
        }
        if (target == 3) {
            return new int[][] {{0, 0, 1}, {2, 0, 0}, {2, 1, 0}, {0, 3, 4}, {1, 2, 5}};
        }
        if (target == 4) {
            return new int[][] {{2, 1, 0}, {0, 0, 2}};
        }
        return new int[][] {{2, 0, 0}, {1, 2, 1}};
    }
}
