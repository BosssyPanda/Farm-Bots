public class Strategy {
    public int distance(int x1, int y1, int x2, int y2) {
        return (x1 - x2) * (x1 - x2) + (y1 - y2) * (y1 - y2);
    }

    public int classify(int[] xs, int[] ys, int[] labels, int qx, int qy, int k) {
        int n = xs.length;
        int[] order = new int[n];
        int[] dist = new int[n];
        for (int i = 0; i < n; i++) {
            order[i] = i;
            dist[i] = distance(xs[i], ys[i], qx, qy);
        }
        for (int i = 0; i < n - 1; i++) {
            int smallest = i;
            for (int j = i + 1; j < n; j++) {
                boolean nearer = dist[order[j]] < dist[order[smallest]];
                boolean sameButEarlier = dist[order[j]] == dist[order[smallest]] && order[j] < order[smallest];
                if (nearer || sameButEarlier) {
                    smallest = j;
                }
            }
            int held = order[i];
            order[i] = order[smallest];
            order[smallest] = held;
        }
        int ones = 0;
        for (int i = 0; i < k; i++) {
            ones = ones + labels[order[i]];
        }
        if (ones > k / 2) {
            return 1;
        }
        return 0;
    }
}
