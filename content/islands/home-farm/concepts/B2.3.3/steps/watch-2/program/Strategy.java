int wheatCount = 3;
int cornCount = 0;
for (int i = 0; i < wheatCount; i++) {
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
drone.watch("cornCount", cornCount);
// cornCount is 0, so i < cornCount is false at once.
for (int i = 0; i < cornCount; i++) {
    drone.plant(Crop.CORN);
    drone.moveEast();
}
drone.plant(Crop.PUMPKIN);
