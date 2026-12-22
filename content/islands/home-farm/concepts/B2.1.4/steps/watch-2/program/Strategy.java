int planted = 0;
for (int i = 0; i < 4; i++) {
    drone.plant(Crop.CARROT);
    drone.moveEast();
    planted = 1;
    drone.watch("planted", planted);
}
