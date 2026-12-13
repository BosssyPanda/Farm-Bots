boolean pastGap = false;
for (int x = 0; x < farm.width(); x++) {
    Crop growing = drone.scan().crop();
    if (growing == Crop.NONE) {
        pastGap = true;
    } else {
        Crop crop = drone.harvest();
        if (pastGap) {
            drone.plant(crop);
        }
    }
    if (x < farm.width() - 1) {
        drone.moveEast();
    }
}
