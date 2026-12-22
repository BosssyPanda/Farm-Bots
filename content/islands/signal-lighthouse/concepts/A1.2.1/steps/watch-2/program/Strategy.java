// Each tile is worth twice the tile before it: 1, 2, 4, 8 and so on.
int rest = 22;
int place = 1;
int total = 0;
while (rest > 0) {
    if (rest % 2 == 1) {
        total = total + place;
        drone.plant(Crop.WHEAT);
    }
    drone.watch("place", place);
    drone.watch("total", total);
    drone.moveEast();
    rest = rest / 2;
    place = place * 2;
}
