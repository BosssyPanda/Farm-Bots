public class Strategy {
    // Return the new value of a move: old + rate * (reward + discount * bestNext - old).
    // learn(2.0, 10.0, 4.0, 0.5, 0.5) is 7.0. This starter returns 0.0 every time.
    public double learn(double old, double reward, double bestNext, double rate, double discount) {
        return 0.0;
    }

    // Return the index of the largest value; a tie goes to the lowest index.
    // greedy({3, 9, 9}) is 1. This starter always returns 0.
    public int greedy(int[] values) {
        return 0;
    }

    // roll is a dice roll from 0 to 99. When roll is below explorePercent, return roll % values.length.
    // Otherwise return greedy(values). choose({4, 8, 6}, 8, 30) is 2. This starter always returns 0.
    public int choose(int[] values, int roll, int explorePercent) {
        return 0;
    }
}
