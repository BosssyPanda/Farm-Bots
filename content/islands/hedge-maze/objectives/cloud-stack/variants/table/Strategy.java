public class Strategy {
    // The customer's layers are the ones from firstOwn up to layer 3. The table is indexed by service.
    public int customerLayers(int service) {
        int[] firstOwn = {0, 1, 3, 4};
        return 4 - firstOwn[service];
    }

    public int providerLayers(int service) {
        int[] firstOwn = {0, 1, 3, 4};
        return firstOwn[service];
    }

    // Walk from the most control to the least and stop at the last service that still has enough layers.
    public int chooseService(int lowestNeeded) {
        int service = 1;
        while (service < 3 && customerLayers(service + 1) >= 4 - lowestNeeded) {
            service++;
        }
        return service;
    }
}
