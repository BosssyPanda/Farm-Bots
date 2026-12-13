public class Strategy {
    public double learn(double old, double reward, double bestNext, double rate, double discount) {
        return old + rate * (reward + discount * bestNext - old);
    }

    public int greedy(int[] values) {
        int best = 0;
        for (int i = 1; i < values.length; i++) {
            if (values[i] > values[best]) {
                best = i;
            }
        }
        return best;
    }

    public int choose(int[] values, int roll, int explorePercent) {
        if (roll < explorePercent) {
            return roll % values.length;
        }
        return greedy(values);
    }
}
