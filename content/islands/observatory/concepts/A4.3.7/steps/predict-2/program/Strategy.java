int[] spring = {1, 0, 1, 1, 0, 1};
int[] autumn = {0, 0, 1, 0, 1, 1};
int switchAt = 3;
int planted = 0;
for (int i = 0; i < spring.length; i++) {
    if (i < switchAt) {
        planted = planted + spring[i];
    } else {
        planted = planted + autumn[i];
    }
    drone.plant(Crop.CORN);
    drone.moveEast();
}
drone.watch("planted", planted);
