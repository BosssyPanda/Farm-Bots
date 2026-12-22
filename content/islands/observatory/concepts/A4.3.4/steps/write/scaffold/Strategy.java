public class Strategy {
    // For each point, return the index of the nearest centre. A tie goes to the lower index.
    public int[] assign(int[] points, int[] centres) {
        int[] groups = new int[points.length];
        for (int i = 0; i < points.length; i++) {
            int best = 0;
            for (int c = 1; c < centres.length; c++) {
                //<edit>
                // Write the if block here: centre c replaces best when it is nearer to points[i].
                //</edit>
            }
            groups[i] = best;
        }
        return groups;
    }
}
