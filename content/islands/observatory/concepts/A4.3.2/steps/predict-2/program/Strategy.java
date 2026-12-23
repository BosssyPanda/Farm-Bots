public class Strategy {
    public int nearestPlot(int[] px, int[] py, int x, int y) {
        int best = 0;
        int bestD = 1000;
        for (int i = 0; i < px.length; i++) {
            int d = (px[i] - x) * (px[i] - x) + (py[i] - y) * (py[i] - y);
            if (d < bestD) {
                bestD = d;
                best = i;
            }
        }
        return best;
    }
}
