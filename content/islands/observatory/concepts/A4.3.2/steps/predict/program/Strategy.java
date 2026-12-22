public class Strategy {
    // Each seed is a point: a size x and a weight y.
    // The squared distance is (x1 - x2) squared plus (y1 - y2) squared.
    // The nearest seed has the smallest squared distance.
    public int distance(int x1, int y1, int x2, int y2) {
        int dx = x1 - x2;
        int dy = y1 - y2;
        return dx * dx + dy * dy;
    }
}
