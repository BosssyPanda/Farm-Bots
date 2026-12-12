Tile tile = drone.scan();
boolean mature = tile.ripe();
boolean dryEnough = tile.moisture() < 50;
boolean ready = mature && dryEnough;
if (ready) {
    drone.harvest();
}
