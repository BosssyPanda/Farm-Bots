int lines = 4;
for (int line = 0; line < lines; line++) {
    drone.watch("translated", line + 1);
    drone.moveEast();
}
for (int line = 0; line < lines; line++) {
    drone.moveWest();
}
for (int line = 0; line < lines; line++) {
    drone.watch("ran", line + 1);
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
