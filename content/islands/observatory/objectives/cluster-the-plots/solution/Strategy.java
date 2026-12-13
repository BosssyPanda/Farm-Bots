public class Strategy {
    // For each point, return the index of the nearest centre (smallest difference, ignoring the sign).
    // When two centres are equally near, the lower index wins. assign({1, 9, 5}, {0, 10}) is {0, 1, 0}.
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

    // groups[i] says which group point i is in. Return the new centre of each group 0 to k - 1:
    // the sum of its points divided by how many there are, as a whole number. update({1, 9, 5}, {0, 1, 0}, 2) is {3, 9}.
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
            centres[g] = sum / count;
        }
        return centres;
    }
}
