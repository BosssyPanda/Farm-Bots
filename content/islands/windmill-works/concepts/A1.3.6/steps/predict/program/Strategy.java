// The wind adds a gust to the speed. The sensor then reads the speed.
// The controller corrects half of the error, which is target - speed.
// Java whole-number division drops the half toward 0.
int target = 60;
int speed = 60;
int[] gusts = {9, -4};
for (int i = 0; i < gusts.length; i++) {
    speed = speed + gusts[i];
    int error = target - speed;
    int change = error / 2;
    speed = speed + change;
}
drone.watch("speed", speed);
