int width = farm.width();
int total = farm.tileAt(0, 0).moisture() + farm.tileAt(1, 0).moisture() + farm.tileAt(2, 0).moisture();
if (width > 3) {
    total = total + farm.tileAt(3, 0).moisture();
}
if (width > 4) {
    total = total + farm.tileAt(4, 0).moisture();
}
if (width > 5) {
    total = total + farm.tileAt(5, 0).moisture();
}
if (width > 6) {
    total = total + farm.tileAt(6, 0).moisture();
}
if (width > 7) {
    total = total + farm.tileAt(7, 0).moisture();
}
if (width > 8) {
    total = total + farm.tileAt(8, 0).moisture();
}
if (width > 9) {
    total = total + farm.tileAt(9, 0).moisture();
}
if (width > 10) {
    total = total + farm.tileAt(10, 0).moisture();
}
if (width > 11) {
    total = total + farm.tileAt(11, 0).moisture();
}
for (int x = 1; x < width; x++) {
    drone.moveEast();
}
if (total >= 30) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CARROT);
}
