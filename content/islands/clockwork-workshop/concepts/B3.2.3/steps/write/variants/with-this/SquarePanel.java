public class SquarePanel extends Panel {
    private int side;
    public SquarePanel(int side) {
        this.side = side;
    }
    @Override
    public int area() {
        //<edit>
        return this.side * this.side;
        //</edit>
    }
}
