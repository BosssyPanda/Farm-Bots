public class Strategy {
    // Gate codes: 0 AND, 1 OR, 2 NAND, 3 NOR, 4 XOR, 5 XNOR. The circuit is (A first B) second C.
    // Return its output column: 8 numbers, 1 or 0, for the rows A B C = 000, 001, 010, 011, 100, 101, 110, 111.
    // table(0, 0) is {0, 0, 0, 0, 0, 0, 0, 1}. This returns all zeros.
    public int[] table(int first, int second) {
        return new int[8];
    }

    // Return true when (A first B) second C and (A third B) fourth C give the same output on every row.
    // same(0, 0, 0, 0) is true.
    public boolean same(int first, int second, int third, int fourth) {
        return false;
    }
}
