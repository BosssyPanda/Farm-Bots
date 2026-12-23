public class SquareFence extends Fence {
    private int side;
    public SquareFence(int side) { this.side = side; }
    @Override
    public int length() { return side * 4; }
}
