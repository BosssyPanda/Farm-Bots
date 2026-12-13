Tile tile = drone.scan();
while (tile.ripe()) {
    drone.harvest();
    drone.moveEast();
    tile = drone.scan();
}
