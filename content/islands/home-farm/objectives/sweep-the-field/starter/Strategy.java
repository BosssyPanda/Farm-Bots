// Plant wheat on every tile, row by row.
// farm.width() is the number of tiles in a row. farm.height() is the number of rows.
// The loop below plants 1 whole row and moves east on every tile but the last.
// Your turn, 1: start an outer loop here that runs once for each row of the field.

for (int x = 0; x < farm.width(); x++) {
    drone.plant(Crop.WHEAT);
    if (x < farm.width() - 1) {
        drone.moveEast();
    }
}
// Your turn, 2: inside the outer loop, walk Bossy back west with a loop that runs width - 1 times.
// Your turn, 3: then move south, unless it was the last row. Close the outer loop after that.
