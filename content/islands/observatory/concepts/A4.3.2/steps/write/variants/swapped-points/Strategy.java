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
            if (best == -1 || distance(qx, qy, xs[i], ys[i]) < distance(qx, qy, xs[best], ys[best])) {
                best = i;
            }
            //</edit>
        }
        return best;
    }
}
