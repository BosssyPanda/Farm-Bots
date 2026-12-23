public class Strategy {
    // size[i] is the size of example i and label[i] is its right answer, from 0 to 2.
    // Return the label of the example whose size is closest to newSize.
    // For {2, 6, 9}, {0, 1, 2} and the new size 7 the answer is 1.
    public int labelOf(int[] size, int[] label, int newSize) {
        int near = 0;
        for (int i = 1; i < size.length; i++) {
            if (Math.abs(size[i] - newSize) < Math.abs(size[near] - newSize)) {
                near = i;
            }
        }
        return label[near];
    }

    // The values come in order, smallest first. The first value starts the first group.
    // A value more than maxJump above the value before it starts a new group. Return the number of groups.
    // For {1, 2, 3, 10, 11, 20} and maxJump 3 the answer is 3.
    public int countGroups(int[] values, int maxJump) {
        int groups = 1;
        for (int i = 1; i < values.length; i++) {
            if (values[i] - values[i - 1] >= maxJump) {
                groups++;
            }
        }
        return groups;
    }

    // action[i] is the action tried in trial i, from 0 to actions - 1, and reward[i] is its reward.
    // Return the action with the largest total reward.
    // For {0, 1, 2, 0, 1, 2}, {1, 4, 2, 3, 5, 0} and 3 actions the totals are 4, 9 and 2, so the answer is 1.
    public int bestAction(int[] action, int[] reward, int actions) {
        int[] score = new int[actions];
        for (int i = 0; i < action.length; i++) {
            score[action[i]] = score[action[i]] + reward[i];
        }
        int best = 0;
        for (int a = 1; a < actions; a++) {
            if (score[a] > score[best]) {
                best = a;
            }
        }
        return best;
    }
}
