int strength = 8;
for (int tile = 0; tile < 7; tile++) {
    if (strength < 2) {
        // Too weak to read: a repeater renews the signal.
        strength = 8;
        drone.plant(Crop.CARROT);
    } else {
        drone.plant(Crop.WHEAT);
    }
    drone.watch("strength", strength);
    strength = strength - 3;
    drone.moveEast();
}
