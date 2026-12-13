// Build the Cart class. A new cart stands at position 0 and has made 0 moves.
// Give each cart its own data: add two private variables, one for the position and one for the moves.
public class Cart {
    private int position;
    private int moves;

    // Add one to this cart's count of moves.
    private void countMove() {
        moves = moves + 1;
    }

    // Wind the cart forward: the position goes up by steps. This counts as one move.
    // Example: on a new cart, forward(3) makes position() 3 and moves() 1.
    public void forward(int steps) {
        position = position + steps;
        countMove();
    }

    // Wind the cart back: the position goes down by steps but never below 0. This counts as one move.
    // Example: at position 2, back(5) makes position() 0.
    public void back(int steps) {
        position = Math.max(0, position - steps);
        countMove();
    }

    // The cart's position on the rail.
    public int position() {
        return position;
    }

    // How many forward and back calls this cart has had.
    public int moves() {
        return moves;
    }
}
