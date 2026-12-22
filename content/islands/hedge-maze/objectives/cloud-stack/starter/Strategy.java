public class Strategy {
    // A cloud stack has 4 layers: 0 hardware, 1 operating system, 2 runtime, 3 application.
    // service 1 is IaaS, 2 is PaaS and 3 is SaaS.
    // Return how many of the 4 layers the customer manages. IaaS gives 3, PaaS gives 1, SaaS gives 0.
    public int customerLayers(int service) {
        return 0;
    }

    // Return how many of the 4 layers the provider manages. IaaS gives 1.
    public int providerLayers(int service) {
        return 0;
    }

    // lowestNeeded is the lowest layer the customer must manage, from 1 to 4 (4 means none).
    // Return the service that leaves the provider the most work and still gives the customer that control.
    // For lowestNeeded 3 the answer is 2. For lowestNeeded 2 it is 1.
    public int chooseService(int lowestNeeded) {
        return 0;
    }
}
