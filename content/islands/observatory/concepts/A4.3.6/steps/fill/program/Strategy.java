public class Strategy {
    // The policy: explore when roll is low, otherwise exploit the best value.
    public int choose(int[] values, int roll, int explorePercent) {
        if (roll ________ explorePercent) {
            return roll ________ values.length;
        }
        return ________(values);
    }

    // The index of the highest value. A tie goes to the lowest index.
    public int greedy(int[] values) {
        int best = 0;
        for (int i = 1; i < values.length; i++) {
            if (values[i] > values[best]) {
                best = i;
            }
        }
        return best;
    }
}
