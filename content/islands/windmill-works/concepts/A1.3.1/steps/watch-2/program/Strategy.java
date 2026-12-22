int free = 5;
int[] wants = {7, 1, 2};
for (int app = 0; app < wants.length; app++) {
    if (wants[app] <= free) {
        free = free - wants[app];
        drone.plant(Crop.WHEAT);
    }
    drone.watch("app", app);
    drone.watch("free", free);
    drone.moveEast();
}
