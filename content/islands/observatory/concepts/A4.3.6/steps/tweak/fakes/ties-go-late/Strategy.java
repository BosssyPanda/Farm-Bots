public class Strategy {
    // An action is a move the drone can make. values[i] is how good action i seems.
    // The agent aims for the highest cumulative reward: the total reward it collects over time.
    // Greedy returns the index of the action with the highest value. A tie goes to the lowest index.
    public int greedy(int[] values) {
        int best = 0;
        for (int i = 1; i < values.length; i++) {
            if (values[i] /*<edit>*/>=/*</edit>*/ values[best]) {
                best = i;
            }
        }
        return best;
    }
}
