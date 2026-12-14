Tile tile = drone.scan();
drone.watch("ripe", tile.ripe());
if (tile.ripe()) {
    drone.harvest();
}
drone.moveEast();
tile = drone.scan();
drone.watch("ripe", tile.ripe());
if (tile.ripe()) {
    drone.harvest();
}
