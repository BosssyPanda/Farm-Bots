// +--------------------------+
// | Hose                     |
// +--------------------------+
// | - length: int            |
// +--------------------------+
// | + Hose(length: int)      |
// | + reach(extra: int): int |
// +--------------------------+
public class Hose {
    private int length;
    public Hose(int length) {
        this.length = length;
    }
    // extra: int is the parameter. The last : int is the return type.
    public int reach(int extra) {
        return length + extra;
    }
}
