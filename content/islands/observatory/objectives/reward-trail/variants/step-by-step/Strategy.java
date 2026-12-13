public class Strategy {
    // Return the new value of a move: old + rate * (reward + discount * bestNext - old).
    // learn(2.0, 10.0, 4.0, 0.5, 0.5) is 7.0.
    public double learn(double old, double reward, double bestNext, double rate, double discount) {
        double target = reward + discount * bestNext;
        double error = target - old;
        return old + rate * error;
    }

    // Return the index of the largest value; a tie goes to the lowest index.
    // greedy({3, 9, 9}) is 1.
    public int greedy(int[] values) {
        int best = values.length - 1;
        for (int i = values.length - 2; i >= 0; i--) {
            if (values[i] >= values[best]) {
                best = i;
            }
        }
        return best;
    }

    // roll is a dice roll from 0 to 99. When roll is below explorePercent, return roll % values.length.
    // Otherwise return greedy(values). choose({4, 8, 6}, 8, 30) is 2.
    public int choose(int[] values, int roll, int explorePercent) {
        int best = greedy(values);
        if (roll >= explorePercent) {
            return best;
        }
        return roll % values.length;
    }
}
