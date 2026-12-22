public class Strategy {
    // firstOwn: the lowest of the 4 layers the customer manages. Layer 0 is the hardware.
    public int firstOwn(int service) {
        if (service == 1) {
            return 1;
        }
        if (service == 2) {
            return 3;
        }
        return 4;
    }

    // The customer manages every layer from firstOwn up to layer 3.
    public int customerLayers(int service) {
        return 4 - firstOwn(service);
    }

    // The provider manages the rest of the 4 layers.
    public int providerLayers(int service) {
        return 4 - customerLayers(service);
    }
}
