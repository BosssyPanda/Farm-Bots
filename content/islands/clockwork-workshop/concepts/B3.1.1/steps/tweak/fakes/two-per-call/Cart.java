public class Cart {
    private int moves;
    public void forward(int steps) {
        moves = moves + /*<edit>*/2/*</edit>*/;
    }
    public int moves() {
        return moves;
    }
}
