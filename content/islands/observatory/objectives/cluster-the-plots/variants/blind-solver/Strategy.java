public class Strategy {
    public int[] assign(int[] points, int[] centres) {
        int[] groups = new int[points.length];
        for (int i = 0; i < points.length; i++) {
            int best = 0;
            for (int c = 1; c < centres.length; c++) {
                if (Math.abs(points[i] - centres[c]) < Math.abs(points[i] - centres[best])) {
                    best = c;
                }
            }
            groups[i] = best;
        }
        return groups;
    }

    public int[] update(int[] points, int[] groups, int k) {
        int[] centres = new int[k];
        for (int g = 0; g < k; g++) {
            int sum = 0;
            int count = 0;
            for (int i = 0; i < points.length; i++) {
                if (groups[i] == g) {
                    sum = sum + points[i];
                    count++;
                }
            }
            if (count > 0) {
                centres[g] = sum / count;
            }
        }
        return centres;
    }
}
