public class Strategy {
    // Wire 0 is A and wire 1 is B. Row i of the list makes wire 2 + i.
    // A row is {code, in1, in2}: 0 is AND, 1 is OR, 2 is NOT. NOT reads only in1.
    public int[][] circuit() {
        return new int[][] {{0, 0, 1}, {2, /*<edit>*/2/*</edit>*/, 0}};
    }
}
