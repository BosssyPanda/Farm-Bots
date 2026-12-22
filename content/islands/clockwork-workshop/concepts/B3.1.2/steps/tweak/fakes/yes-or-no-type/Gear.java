// +--------------------------+
// | Gear                     |
// +--------------------------+
// | - turns: int             |
// +--------------------------+
// | + turn(times: int): void |
// | + getTurns(): int        |
// +--------------------------+
public class Gear {
    private int turns;
    public void turn(int times) {
        turns = turns + times;
    }
    public /*<edit>*/boolean/*</edit>*/ getTurns() {
        return turns;
    }
}
