// 8 devices stand on tiles 0 to 7. Devices 0 to 3 are in segment 0, devices 4 to 7 in segment 1.
// Device 1 sends a broadcast. Only devices in its own segment receive it.
int[] segment = {0, 0, 0, 0, 1, 1, 1, 1};
int sender = 1;
int reached = 0;
for (int d = 0; d < segment.length; d++) {
    if (d != sender && segment[d] == segment[sender]) {
        drone.plant(Crop.WHEAT);
        reached++;
    }
    drone.moveEast();
}
drone.watch("reached", reached);
