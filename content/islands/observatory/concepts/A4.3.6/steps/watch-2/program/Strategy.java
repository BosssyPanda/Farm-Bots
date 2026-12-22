double value = 8.0;
double reward = -8.0;
double bestNext = 0.0;
double rate = 0.25;
double discount = 0.5;
for (int round = 0; round < 5; round++) {
    double target = reward + discount * bestNext;
    value = value + rate * (target - value);
    drone.watch("value", value);
    if (value > 0) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
