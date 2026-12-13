public class Strategy {
    public int nearest(int point, int[] centres) {
        int best = 0;
        int bestGap = Math.abs(point - centres[0]);
        for (int c = 1; c < centres.length; c++) {
            int gap = Math.abs(point - centres[c]);
            if (gap < bestGap) {
                best = c;
                bestGap = gap;
            }
        }
        return best;
    }

    public int[] assign(int[] points, int[] centres) {
        int[] groups = new int[points.length];
        for (int i = 0; i < points.length; i++) {
            groups[i] = nearest(points[i], centres);
        }
        return groups;
    }

    public int[] update(int[] points, int[] groups, int k) {
        int[] sums = new int[k];
        int[] counts = new int[k];
        for (int i = 0; i < points.length; i++) {
            sums[groups[i]] += points[i];
            counts[groups[i]]++;
        }
        int[] centres = new int[k];
        for (int g = 0; g < k; g++) {
            centres[g] = sums[g] / counts[g];
        }
        return centres;
    }
}
