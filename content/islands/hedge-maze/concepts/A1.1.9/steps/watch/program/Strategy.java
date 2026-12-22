// Index 0 is IaaS, 1 is PaaS and 2 is SaaS. A cloud stack has 4 layers, 0 to 3.
// firstOwn is the lowest layer the customer manages. The provider manages the layers below it.
int[] firstOwn = {1, 3, 4};
for (int service = 0; service < 3; service++) {
    int customerLayers = 4 - firstOwn[service];
    int providerLayers = firstOwn[service];
    if (customerLayers > 0) {
        drone.plant(Crop.WHEAT);
    }
    drone.watch("customer layers", customerLayers);
    drone.watch("provider layers", providerLayers);
    drone.moveEast();
}
