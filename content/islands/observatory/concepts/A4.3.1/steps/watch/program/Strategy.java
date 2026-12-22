// Linear regression predicts 1 number from another with a straight line.
// The input is the independent variable: here, rain.
// The output is the dependent variable: here, harvest. It depends on rain.
// The line is harvest = slope * rain + intercept.
// The slope is the extra harvest for 1 more unit of rain.
// The intercept is the harvest when rain is 0.
// Bossy starts at (0, 0). He goes down harvest tiles and plants.
int slope = 2;
int intercept = 1;
for (int rain = 0; rain < 5; rain++) {
    int harvest = slope * rain + intercept;
    drone.watch("rain", rain);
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
