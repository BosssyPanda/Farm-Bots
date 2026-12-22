int[] sizes = {2, 5, 3, 4, 1};
int capacity = 10;
int used = 0;
for (int i = 0; i < sizes.length; i++) {
    if (used + sizes[i] <= capacity) {
        used = used + sizes[i];
        drone.plant(Crop.WHEAT);
    } else {
        drone.plant(Crop.CARROT);
    }
    drone.watch("used", used);
    drone.moveEast();
}
