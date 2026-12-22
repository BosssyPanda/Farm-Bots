public class Strategy {
    public int customerLayers(int service) {
        if (service == 1) {
            return 3;
        }
        if (service == 2) {
            return 1;
        }
        return 0;
    }

    // Return whichever of services a and b leaves more layers to the customer.
    public int moreControl(int a, int b) {
        int winner = 0;
        //<edit>
        winner = a;
        if (customerLayers(b) > customerLayers(a)) { winner = b; }
        //</edit>
        return winner;
    }
}
