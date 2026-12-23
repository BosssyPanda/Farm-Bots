// Walk along row 0 and add up the moisture of every tile.
// On the last tile, plant wheat if the total is 30 or more, or carrot if it is less.
int total = 0;
for (int x = 0; x < farm.width(); x++) {
    // Your turn, 1: add the moisture of the tile Bossy stands on to total. Write it here.
    
    // Bossy moves east on every tile but the last:
    if (x < farm.width() - 1) {
        drone.moveEast();
    }
}
// Your turn, 2: after the loop, plant wheat if total is 30 or more, else carrot. Write an if and an else here.
