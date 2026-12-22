public class Strategy {
    // Extra features slow training and can cause overfitting: the model fits its
    // training data too closely and then predicts new data badly.
    // scores[c] is the score of the feature in column c. On a tie, the lower column stays.
    public int bestColumn(int[] scores) {
        int best = 0;
        for (int c = 1; c < ________; c++) {
            if (scores[c] ________ scores[best]) {
                best = ________;
            }
        }
        return best;
    }
}
