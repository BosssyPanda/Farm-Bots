int target = /*<edit>*/9/*</edit>*/;
for (int step = 0; step < 4; step++) {
    int speed = drone.x();
    int error = target - speed;
    int change = error / 2;
    for (int k = 0; k < change; k++) {
        drone.moveEast();
    }
}
