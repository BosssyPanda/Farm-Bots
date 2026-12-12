Tile tile = drone.scan();
if (tile.ripe() && tile.moisture() <= 50) {
    drone.harvest();
}
