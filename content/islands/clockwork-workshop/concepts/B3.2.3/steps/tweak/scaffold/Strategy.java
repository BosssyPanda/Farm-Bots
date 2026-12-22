public class Strategy {
    public boolean firstBigger(int a, int b) {
        Panel first = new SquarePanel(a);
        Panel second = new SquarePanel(b);
        return first.bigger(second);
    }
}
