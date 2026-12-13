public class Strategy {
    // Return the squared distance between two points: (x1 - x2) squared plus (y1 - y2) squared.
    // distance(1, 2, 4, 6) is 25.
    public int distance(int x1, int y1, int x2, int y2) {
        int dx = x1 - x2;
        int dy = y1 - y2;
        return dx * dx + dy * dy;
    }

    // Seed i is at (xs[i], ys[i]) and has labels[i]: 0 is a weed, 1 is a crop. The new seed is at (qx, qy).
    // Return the label that most of the k nearest seeds carry; on a tie in distance the lower index is nearer.
    // classify({4, 7, 8}, {0, 0, 0}, {0, 1, 1}, 5, 0, 3) is 1.
    public int classify(int[] xs, int[] ys, int[] labels, int qx, int qy, int k) {
        boolean[] used = new boolean[xs.length];
        int ones = 0;
        for (int round = 0; round < k; round++) {
            int best = -1;
            for (int i = 0; i < xs.length; i++) {
                if (!used[i] && (best == -1 || distance(xs[i], ys[i], qx, qy) < distance(xs[best], ys[best], qx, qy))) {
                    best = i;
                }
            }
            used[best] = true;
            ones = ones + labels[best];
        }
        if (ones * 2 > k) {
            return 1;
        }
        return 0;
    }
}
