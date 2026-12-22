// +--------------------------+
// | Hose                     |
// +--------------------------+
// | - length: int            |
// +--------------------------+
// | + reach(extra: int): int |
// +--------------------------+
public class Hose {
    private int length = 2;
    // extra: int is the parameter. The last : int is the return type.
    public int reach(int extra) {
        return length + extra;
    }
}
