// A signal starts with strength 9 and loses 2 on every tile of cable. This is attenuation.
// Bossy plants wheat on each tile where the signal is still strong enough to read: 3 or more.
int strength = 9;
for (int tile = 0; tile < 8; tile++) {
    drone.watch("strength", strength);
    if (strength >= 3) {
        drone.plant(Crop.WHEAT);
    }
    strength = strength - 2;
    drone.moveEast();
}
