public class Cart {
    private int moves;
    public void forward(int steps) {
        moves = moves + /*<edit>*/steps/*</edit>*/;
    }
    public int moves() {
        return moves;
    }
}
