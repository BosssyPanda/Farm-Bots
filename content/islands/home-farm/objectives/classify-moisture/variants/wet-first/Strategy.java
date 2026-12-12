Tile first = drone.scan();
if (first.moisture() >= 70) {
    drone.plant(Crop.CORN);
} else if (first.moisture() >= 30) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CARROT);
}
drone.moveEast();
Tile second = drone.scan();
if (second.moisture() >= 70) {
    drone.plant(Crop.CORN);
} else if (second.moisture() >= 30) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CARROT);
}
drone.moveEast();
Tile third = drone.scan();
if (third.moisture() >= 70) {
    drone.plant(Crop.CORN);
} else if (third.moisture() >= 30) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CARROT);
}
