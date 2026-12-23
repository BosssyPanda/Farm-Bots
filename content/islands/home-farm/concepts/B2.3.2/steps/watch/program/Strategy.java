// drone.scan() reads the tile under Bossy. It gives a Tile: .moisture() is its moisture
// and .ripe() says if the crop is ready.
// drone.watch shows a value on a small tag, so you can see it.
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
