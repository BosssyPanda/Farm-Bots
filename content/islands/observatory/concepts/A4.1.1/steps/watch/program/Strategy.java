// Bossy tries 1 action in each of 6 trials and earns a reward. Each action has a score.
// A reward of 3 or more gets a carrot. Bossy moves east after each trial.
int[] action = {0, 1, 2, 0, 1, 2};
int[] reward = {1, 4, 2, 3, 5, 0};
int[] score = new int[3];
for (int i = 0; i < action.length; i++) {
    score[action[i]] = score[action[i]] + reward[i];
    if (reward[i] >= 3) {
        drone.plant(Crop.CARROT);
    }
    drone.watch("action", action[i]);
    drone.watch("score", score[action[i]]);
    drone.moveEast();
}
