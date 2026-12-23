public class Strategy {
    // Finished for you: the output of one gate. 0 AND, 1 OR, 2 NAND, 3 NOR, 4 XOR, 5 XNOR.
    private boolean gate(int code, boolean a, boolean b) {
        if (code == 0) {
            return a && b;
        }
        if (code == 1) {
            return a || b;
        }
        if (code == 2) {
            return !(a && b);
        }
        if (code == 3) {
            return !(a || b);
        }
        if (code == 4) {
            return a != b;
        }
        return a == b;
    }

    // Gate codes: 0 AND, 1 OR, 2 NAND, 3 NOR, 4 XOR, 5 XNOR. The circuit is (A first B) second C.
    // Return its output column: 8 numbers, 1 or 0, for the rows A B C = 000, 001, 010, 011, 100, 101, 110, 111.
    // table(0, 0) is {0, 0, 0, 0, 0, 0, 0, 1}. This returns all zeros.
    public int[] table(int first, int second) {
        int[] column = new int[8];
        int row = 0;
        for (int a = 0; a <= 1; a++) {
            for (int b = 0; b <= 1; b++) {
                for (int c = 0; c <= 1; c++) {
                    // WRITE 6 LINES HERE (they run once for each row), in this order:
                    // 1. middle: the output of gate first on A and B (a == 1 is true when a is 1).
                    // 2. out: the output of gate second on middle and C.
                    // 3. When out is true, put 1 in column at index row (3 lines: the if, its line and the closing brace).
                    // 4. Then add 1 to row.
                    
                }
            }
        }
        return column;
    }

    // Finished for you: return true when (A first B) second C and (A third B) fourth C give the same output on every row.
    // same(0, 0, 0, 0) is true.
    public boolean same(int first, int second, int third, int fourth) {
        int[] one = table(first, second);
        int[] two = table(third, fourth);
        for (int i = 0; i < 8; i++) {
            if (one[i] != two[i]) {
                return false;
            }
        }
        return true;
    }
}
