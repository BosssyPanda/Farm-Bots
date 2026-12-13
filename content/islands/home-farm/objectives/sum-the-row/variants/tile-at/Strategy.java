int width = farm.width();
int total = 0;
for (int x = 0; x < width; x++) {
    total += farm.tileAt(x, 0).moisture();
}
for (int x = 1; x < width; x++) {
    drone.moveEast();
}
Crop crop = Crop.CARROT;
if (total >= 30) {
    crop = Crop.WHEAT;
}
drone.plant(crop);
