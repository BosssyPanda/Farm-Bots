// The farm calls each method with a list of scores: at least 1 score, at most 12.
public class Strategy {
    // Return true when no score is lower than the one before it.
    public boolean improved(int[] scores) {
        return false;
    }

    // If the scores improved, return the average of the back half (from index scores.length / 2).
    // If not, return the average of every score. Use whole-number division.
    public int finalAverage(int[] scores) {
        return 0;
    }
}
