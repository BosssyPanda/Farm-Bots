Tile tile = drone.scan();
if (tile.ripe()) {
    if (tile.moisture() < 50) {
        drone.harvest();
    }
}
