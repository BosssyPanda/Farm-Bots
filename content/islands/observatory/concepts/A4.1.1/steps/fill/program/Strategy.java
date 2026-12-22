public class Strategy {
    // bestAction returns the action with the largest total reward.
    // Reinforcement learning keeps a score for each action and prefers the best.
    public int bestAction(int[] action, int[] reward, int actions) {
        int[] score = new int[actions];
        for (int i = 0; i < action.length; i++) {
            score[action[i]] = score[action[i]] + ________;
        }
        int best = 0;
        for (int a = 1; a < actions; a++) {
            if (score[a] ________ score[best]) {
                best = a;
            }
        }
        return ________;
    }
}
