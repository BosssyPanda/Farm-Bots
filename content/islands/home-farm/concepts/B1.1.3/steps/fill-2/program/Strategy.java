int walk = ________;
for (int run = 0; run < 2; run++) {
    for (int i = 0; i < walk; i++) {
        drone.moveEast();
    }
    drone.plant(Crop.CORN);
    walk = walk + ________;
}
