int[] action = {3, 1, 3, 0, 1, 3};
int[] reward = {-2, 3, 4, 2, -1, -3};
int[] score = new int[4];
for (int i = 0; i < action.length; i++) {
    int a = action[i];
    score[a] = score[a] + reward[i];
    if (reward[i] < 0) {
        drone.plant(Crop.PUMPKIN);
    }
    drone.watch("action", a);
    drone.watch("score", score[a]);
    drone.moveEast();
}
