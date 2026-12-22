public class Strategy {
    // providerLayers counts the layers the provider manages. 1 is IaaS, 2 is PaaS, 3 is SaaS.
    // The provider manages every layer below the lowest one the customer manages.
    public int providerLayers(int service) {
        int firstOwn = 4;
        if (service == 1) {
            firstOwn = 1;
        }
        if (service == 2) {
            firstOwn = 3;
        }
        int count = /*<edit>*/0/*</edit>*/;
        for (int layer = 0; layer < firstOwn; layer++) {
            count++;
        }
        return count;
    }
}
