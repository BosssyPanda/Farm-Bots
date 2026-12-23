// The farm calls each method with a list of scores: at least 1 score, at most 12.
public class Strategy {
    // Return true when no score is lower than the one before it.
    public boolean improved(int[] scores) {
        // Your turn, 1: loop with i from 1 up to the last index.
        // Inside it, return false as soon as scores[i] is lower than scores[i - 1].
        // After the loop, return true: change the line below.
        return false;
    }

    // If the scores improved, return the average of the back half (from index scores.length / 2).
    // If not, return the average of every score. Use whole-number division.
    public int finalAverage(int[] scores) {
        int start = 0;
        // Your turn, 2: if improved(scores) is true, set start to scores.length / 2.
        
        int sum = 0;
        for (int i = start; i < scores.length; i++) {
            sum = sum + scores[i];
        }
        return sum / (scores.length - start);
    }
}
