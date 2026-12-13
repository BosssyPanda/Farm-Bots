public class Strategy {
    public int distance(int x1, int y1, int x2, int y2) {
        int dx = x1 - x2;
        int dy = y1 - y2;
        return dx * dx + dy * dy;
    }

    public int classify(int[] xs, int[] ys, int[] labels, int qx, int qy, int k) {
        boolean[] used = new boolean[xs.length];
        int ones = 0;
        int taken = 0;
        for (int round = 0; round < k; round++) {
            int best = -1;
            for (int i = 0; i < xs.length; i++) {
                if (!used[i] && (best == -1 || distance(xs[i], ys[i], qx, qy) < distance(xs[best], ys[best], qx, qy))) {
                    best = i;
                }
            }
            if (best == -1) {
                break;
            }
            used[best] = true;
            ones = ones + labels[best];
            taken++;
        }
        if (ones * 2 > taken) {
            return 1;
        }
        return 0;
    }
}
