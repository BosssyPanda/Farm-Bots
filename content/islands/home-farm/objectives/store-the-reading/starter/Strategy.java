// Swap the crops on (0, 0) and (1, 0).
// This stores the first harvest in a variable. Pick the second crop too,
// then plant each crop on the other tile.
// drone.moveWest() moves Bossy 1 tile west.
Crop first = drone.harvest();
