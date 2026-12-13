// Build a SquarePanel: a panel with one side. Its area is side * side.
public class SquarePanel extends Panel {
    private int side;

    public SquarePanel(int side) {
        this.side = side;
    }

    @Override
    public int area() {
        return side * side;
    }
}
