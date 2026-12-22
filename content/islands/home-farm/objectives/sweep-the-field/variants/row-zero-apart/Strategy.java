// Plant wheat on every tile, row by row.
// This plants only the tile Bossy starts on.
// farm.width() is the number of tiles in a row.
// farm.height() is the number of rows.
// moveWest() and moveSouth() also move Bossy.
// A loop can hold another loop.
drone.plant(Crop.WHEAT);
for (int x = 1; x < farm.width(); x++) {
    drone.moveEast();
    drone.plant(Crop.WHEAT);
}
for (int y = 1; y < farm.height(); y++) {
    for (int back = 1; back < farm.width(); back++) {
        drone.moveWest();
    }
    drone.moveSouth();
    drone.plant(Crop.WHEAT);
    for (int x = 1; x < farm.width(); x++) {
        drone.moveEast();
        drone.plant(Crop.WHEAT);
    }
}
