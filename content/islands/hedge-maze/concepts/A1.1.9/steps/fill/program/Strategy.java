public class Strategy {
    // IaaS 1 leaves 3 layers to the customer, PaaS 2 leaves 1 and SaaS 3 leaves 0.
    public int customerLayers(int service) {
        if (service == 1) {
            return 3;
        }
        if (service == 2) {
            return 1;
        }
        return 0;
    }

    // lowestNeeded 3 means the customer must manage layer 3 and up, which is 1 layer.
    public int chooseService(int lowestNeeded) {
        int needed = ________ - lowestNeeded;
        int best = 1;
        for (int service = 2; service <= 3; service++) {
            if (customerLayers(service) >= ________) {
                best = ________;
            }
        }
        return best;
    }
}
