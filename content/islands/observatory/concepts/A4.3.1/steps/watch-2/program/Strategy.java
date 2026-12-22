int slope = -2;
int intercept = 5;
for (int frost = 0; frost < 3; frost++) {
    int harvest = slope * frost + intercept;
    drone.watch("harvest", harvest);
    for (int i = 0; i < harvest; i++) {
        drone.moveSouth();
    }
    drone.plant(Crop.WHEAT);
    for (int i = 0; i < harvest; i++) {
        drone.moveNorth();
    }
    drone.moveEast();
}
