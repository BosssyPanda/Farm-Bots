int[] firstOwn = {1, 3, 4};
int service = 1;
for (int layer = 0; layer < 4; layer++) {
    // Layers below firstOwn belong to the provider.
    if (layer < firstOwn[service - 1]) {
        drone.plant(Crop.CARROT);
    } else {
        drone.plant(Crop.WHEAT);
    }
    drone.watch("layer", layer);
    drone.moveEast();
}
