int[] packets = {6, 1, 2, 9, 6, 4};
int passed = 0;
for (int i = 0; i < packets.length; i++) {
    if (packets[i] != 2 && packets[i] != 6) {
        passed++;
        drone.plant(Crop.WHEAT);
    }
    drone.watch("passed", passed);
    drone.moveEast();
}
