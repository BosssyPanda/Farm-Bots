public class Strategy {
    // 4 layers. The customer manages 3 with IaaS, 1 with PaaS and 0 with SaaS.
    public int customerLayers(int service) {
        if (service == 1) { return 3; }
        if (service == 2) { return 1; }
        return 0;
    }

    public int providerTotal(int[] services) {
        int total = 0;
        for (int i = 0; i < services.length; i++) {
            total = total + 4 - customerLayers(services[i]);
        }
        return total;
    }
}
