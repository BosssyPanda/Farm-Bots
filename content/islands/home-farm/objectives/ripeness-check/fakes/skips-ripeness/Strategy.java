Tile tile = drone.scan();
if (tile.moisture() < 50) {
    drone.harvest();
}
