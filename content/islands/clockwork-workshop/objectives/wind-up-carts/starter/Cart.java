// Build the Cart class. A new cart stands at position 0 and has made 0 moves.
// Give each cart its own data: add two private variables, one for the position and one for the moves.
public class Cart {
    // Wind the cart forward: the position goes up by steps. This counts as one move.
    // Example: on a new cart, forward(3) makes position() 3 and moves() 1.
    public void forward(int steps) {
    }

    // Wind the cart back: the position goes down by steps but never below 0. This counts as one move.
    // Example: at position 2, back(5) makes position() 0.
    public void back(int steps) {
    }

    // The cart's position on the rail.
    public int position() {
        return 0;
    }

    // How many forward and back calls this cart has had.
    public int moves() {
        return 0;
    }
}
