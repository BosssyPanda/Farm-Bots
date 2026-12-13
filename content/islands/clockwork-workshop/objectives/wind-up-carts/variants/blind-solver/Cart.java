public class Cart {
    private int position;
    private int moves;

    public void forward(int steps) {
        position = position + steps;
        moves = moves + 1;
    }

    public void back(int steps) {
        position = position - steps;
        if (position < 0) {
            position = 0;
        }
        moves = moves + 1;
    }

    public int position() {
        return position;
    }

    public int moves() {
        return moves;
    }
}
