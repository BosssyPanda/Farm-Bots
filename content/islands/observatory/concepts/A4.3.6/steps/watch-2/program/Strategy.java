double value = 8.0;
double reward = -8.0;
// bestNext is the best value of the next state: what the drone sees after its move.
double bestNext = 0.0;
double rate = 0.25;
// discount says how much that future value counts, from 0 to 1.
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
