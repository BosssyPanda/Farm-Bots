int wheatCount = 3;
int cornCount = 0;
for (int i = 0; i < wheatCount; i++) {
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
drone.watch("cornCount", cornCount);
// cornCount is 0, and 0 < 0 is false.
for (int i = 0; i < cornCount; i++) {
    drone.plant(Crop.CORN);
    drone.moveEast();
}
drone.plant(Crop.PUMPKIN);
