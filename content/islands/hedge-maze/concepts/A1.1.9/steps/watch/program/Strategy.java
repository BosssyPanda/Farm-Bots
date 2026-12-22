// Service 1 is IaaS, 2 is PaaS and 3 is SaaS. A cloud stack has 4 layers, 0 to 3.
// firstOwn is the lowest layer the customer manages. The provider manages the layers below it.
int[] firstOwn = {1, 3, 4};
for (int service = 1; service <= 3; service++) {
    // A list starts at entry 0, so service 1 reads entry 0.
    int customerLayers = 4 - firstOwn[service - 1];
    int providerLayers = firstOwn[service - 1];
    if (customerLayers > 0) {
        drone.plant(Crop.WHEAT);
    }
    drone.watch("customer layers", customerLayers);
    drone.watch("provider layers", providerLayers);
    drone.moveEast();
}
