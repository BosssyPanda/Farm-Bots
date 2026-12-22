public class Strategy {
    // village[i] is 0 when request i came from Hill and 1 when it came from Dale.
    // approved[i] is 1 when the learned rule gave request i water, else 0.
    // Return the share of the requests of village group that were approved, from 0.0 to 1.0.
    // For village {0, 0, 1, 1} and approved {1, 1, 1, 0}, group 0 gives 1.0 and group 1 gives 0.5.
    public double approvalRate(int[] village, int[] approved, int group) {
        return 0.0;
    }

    // Return how far apart the rates of Hill and Dale are. A gap is never negative. The example gives 0.5.
    public double gap(int[] village, int[] approved) {
        return 0.0;
    }

    // Return true when the gap is more than limit. With the limit 0.2 the example gives true.
    public boolean isUnfair(int[] village, int[] approved, double limit) {
        return false;
    }
}
