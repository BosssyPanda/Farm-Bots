public class Strategy {
    // taken[a] is 1 when address a is in use. A DHCP server lends the lowest free address.
    public int leaseAddress(int[] taken) {
        for (int a = 0; a < taken.length; a++) {
            //<edit>
            if (taken[a] == 1) {
                return a;
            }
            //</edit>
        }
        return -1;
    }
}
