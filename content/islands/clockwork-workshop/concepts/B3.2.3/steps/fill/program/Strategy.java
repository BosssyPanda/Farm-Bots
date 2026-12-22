public class Strategy {
    public int cost(int side) {
        return new SquarePanel(side).paintCost();
    }
}
