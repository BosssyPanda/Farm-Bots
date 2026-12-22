Tile tile = drone.scan();
if (tile.moisture() < 50) {
    drone.plant(Crop.CARROT);
} else {
    drone.plant(Crop.CORN);
}
drone.moveEast();
tile = drone.scan();
if (tile.moisture() < 50) {
    drone.plant(Crop.CARROT);
} else {
    drone.plant(Crop.CORN);
}
