public class Strategy {
    // Return the squared distance between two points: (x1 - x2) squared plus (y1 - y2) squared.
    // distance(1, 2, 4, 6) is 25. This starter returns 0 for every pair.
    public int distance(int x1, int y1, int x2, int y2) {
        return 0;
    }

    // Seed i is at (xs[i], ys[i]) and has labels[i]: 0 is a weed, 1 is a crop. The new seed is at (qx, qy).
    // Return the label that most of the k nearest seeds carry; on a tie in distance the lower index is nearer.
    // classify({4, 7, 8}, {0, 0, 0}, {0, 1, 1}, 5, 0, 3) is 1. This starter always says weed.
    public int classify(int[] xs, int[] ys, int[] labels, int qx, int qy, int k) {
        return 0;
    }
}
