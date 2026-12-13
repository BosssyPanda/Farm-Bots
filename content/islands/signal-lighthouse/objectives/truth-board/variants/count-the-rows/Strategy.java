public class Strategy {
    // The output of one gate: 0 AND, 1 OR, 2 NAND, 3 NOR, 4 XOR, 5 XNOR.
    private boolean gate(int code, boolean a, boolean b) {
        boolean both = a && b;
        boolean either = a || b;
        if (code == 0) {
            return both;
        } else if (code == 1) {
            return either;
        } else if (code == 2) {
            return !both;
        } else if (code == 3) {
            return !either;
        } else if (code == 4) {
            return either && !both;
        } else {
            return !either || both;
        }
    }

    // Gate codes: 0 AND, 1 OR, 2 NAND, 3 NOR, 4 XOR, 5 XNOR. The circuit is (A first B) second C.
    // Return its output column: 8 numbers, 1 or 0, for the rows A B C = 000, 001, 010, 011, 100, 101, 110, 111.
    // table(0, 0) is {0, 0, 0, 0, 0, 0, 0, 1}.
    public int[] table(int first, int second) {
        int[] column = new int[8];
        for (int row = 0; row < 8; row++) {
            boolean a = row / 4 == 1;
            boolean b = row / 2 % 2 == 1;
            boolean c = row % 2 == 1;
            boolean out = gate(second, gate(first, a, b), c);
            if (out) {
                column[row] = 1;
            } else {
                column[row] = 0;
            }
        }
        return column;
    }

    // Return true when (A first B) second C and (A third B) fourth C give the same output on every row.
    // same(0, 0, 0, 0) is true.
    public boolean same(int first, int second, int third, int fourth) {
        int[] one = table(first, second);
        int[] two = table(third, fourth);
        int row = 0;
        while (row < 8) {
            if (one[row] != two[row]) {
                return false;
            }
            row++;
        }
        return true;
    }
}
