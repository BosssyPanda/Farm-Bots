public class Strategy {
    public int score(int[] medium, int[] weights) {
        int total = 0;
        for (int j = 0; j < medium.length; j++) {
            total = total + medium[j] * weights[j];
        }
        return total;
    }

    // bestScore: the highest weighted total among the media.
    public int bestScore(int[][] media, int[] weights) {
        int best = 0;
        for (int m = 0; m < media.length; m++) {
            //<edit>
            if (score(media[m], weights) < best) {
                best = score(media[m], weights);
            }
            //</edit>
        }
        return best;
    }
}
