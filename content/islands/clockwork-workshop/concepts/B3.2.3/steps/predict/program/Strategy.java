public class Strategy {
    public int cost(int width, int height) {
        return new RectPanel(width, height).paintCost();
    }
}
