// Plant on (0, 0), (1, 0) and (2, 0), each by its own moisture:
// below 30 a carrot, from 30 to 69 wheat, 70 or more corn.
// The first 2 tiles are done for you. Bossy now stands on (2, 0).
int moisture = drone.scan().moisture();
if (moisture < 30) {
    drone.plant(Crop.CARROT);
} else if (moisture < 70) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CORN);
}
drone.moveEast();
moisture = drone.scan().moisture();
if (moisture < 30) {
    drone.plant(Crop.CARROT);
} else if (moisture < 70) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CORN);
}
drone.moveEast();
moisture = drone.scan().moisture();
// Your turn, on (2, 0). Write the same chain, in this order:
// 1. if moisture is below 30, plant a carrot
// 2. else if moisture is below 70, plant wheat
// 3. else plant corn
