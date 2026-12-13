// The farm calls this file. You do not change it.
public class Strategy {
    // Two carts, first and second, make the same list of moves.
    // carts[i] is 0 for the first cart and anything else for the second.
    // A positive steps[i] winds the cart forward; a negative one winds it back by -steps[i].
    public int[] wind(int[] carts, int[] steps) {
        Cart first = new Cart();
        Cart second = new Cart();
        for (int i = 0; i < carts.length; i++) {
            Cart cart = first;
            if (carts[i] != 0) {
                cart = second;
            }
            if (steps[i] > 0) {
                cart.forward(steps[i]);
            } else {
                cart.back(-steps[i]);
            }
        }
        return new int[] {first.position(), first.moves(), second.position(), second.moves()};
    }
}
