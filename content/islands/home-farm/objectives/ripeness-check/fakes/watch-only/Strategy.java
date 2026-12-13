Tile tile = drone.scan();
boolean ready = tile.ripe() && tile.moisture() < 50;
drone.watch("ready", ready);
