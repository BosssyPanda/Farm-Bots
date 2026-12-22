public class Strategy {
    public int distance(int x1, int y1, int x2, int y2) {
        int dx = x1 - x2;
        int dy = y1 - y2;
        return dx * dx + dy * dy;
    }

    public int nearest(int[] xs, int[] ys, int qx, int qy) {
        int best = -1;
        for (int i = 0; i < xs.length; i++) {
            //<edit>
            if (best == -1 || distance(xs[i], ys[i], qx, qy) <= distance(xs[best], ys[best], qx, qy)) {
                best = i;
            }
            //</edit>
        }
        return best;
    }
}
