public class Strategy {
    // The policy is the rule for choosing an action. values[i] is the value of action i.
    // Explore: try an action at random. Exploit: pick the action with the best value.
    // The % sign gives the remainder after dividing: 14 % 4 is 2.
    // roll is a random number from 0 to 99. It decides whether to explore.
    public int choose(int[] values, int roll, int explorePercent) {
        if (roll < explorePercent) {
            return roll % values.length;
        }
        return greedy(values);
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
