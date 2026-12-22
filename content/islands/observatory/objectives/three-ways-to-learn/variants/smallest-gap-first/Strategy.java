public class Strategy {
    // The closest example is found by the smallest distance, kept as a number.
    public int labelOf(int[] size, int[] label, int newSize) {
        int answer = label[0];
        int smallest = Math.abs(size[0] - newSize);
        for (int i = 1; i < size.length; i++) {
            int distance = Math.abs(size[i] - newSize);
            if (distance < smallest) {
                smallest = distance;
                answer = label[i];
            }
        }
        return answer;
    }

    public int countGroups(int[] values, int maxJump) {
        int jumps = 0;
        for (int i = 1; i < values.length; i++) {
            if (values[i] - values[i - 1] > maxJump) {
                jumps++;
            }
        }
        return jumps + 1;
    }

    public int bestAction(int[] action, int[] reward, int actions) {
        int best = 0;
        int bestTotal = -1;
        for (int a = 0; a < actions; a++) {
            int total = 0;
            for (int i = 0; i < action.length; i++) {
                if (action[i] == a) {
                    total = total + reward[i];
                }
            }
            if (total > bestTotal) {
                bestTotal = total;
                best = a;
            }
        }
        return best;
    }
}
