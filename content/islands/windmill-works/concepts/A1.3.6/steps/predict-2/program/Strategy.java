int target = 40;
int speed = 10;
int passes = 0;
while (target - speed > 1) {
    int error = target - speed;
    speed = speed + error / 2;
    passes++;
    drone.plant(Crop.CARROT);
    drone.moveEast();
}
drone.watch("passes", passes);
