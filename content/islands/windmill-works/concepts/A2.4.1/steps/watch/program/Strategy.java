// A firewall checks each packet and decides to let it in or stop it.
// A blacklist names what to block. Every other packet passes.
// packets[i] is the port that packet i wants. Port 7 is blocked.
int[] packets = {2, 7, 4, 7, 1};
int blocked = 7;
int passed = 0;
for (int i = 0; i < packets.length; i++) {
    if (packets[i] != blocked) {
        passed++;
        drone.plant(Crop.WHEAT);
    }
    drone.watch("passed", passed);
    drone.moveEast();
}
