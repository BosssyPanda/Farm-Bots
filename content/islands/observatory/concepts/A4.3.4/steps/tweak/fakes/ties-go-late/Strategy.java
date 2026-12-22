public class Strategy {
    // Returns the index of the centre nearest to point. A tie goes to the lower index.
    // best is the index of the nearest centre seen so far.
    public int nearest(int point, int[] centres) {
        int best = 0;
        for (int c = 1; c < centres.length; c++) {
            if (Math.abs(point - centres[c]) /*<edit>*/<=/*</edit>*/ Math.abs(point - centres[best])) {
                best = c;
            }
        }
        return best;
    }
}
