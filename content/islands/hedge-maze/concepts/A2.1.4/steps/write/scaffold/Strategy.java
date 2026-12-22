public class Strategy {
    private boolean isTaken(int[] taken, int address) {
        for (int i = 0; i < taken.length; i++) {
            if (taken[i] == address) {
                return true;
            }
        }
        return false;
    }

    // DHCP leases the lowest address from 1 that is not in taken.
    public int leaseAddress(int[] taken) {
        int address = 0;
        //<edit>
        // Start at address 1. While that address is taken, try the next one.
        //</edit>
        return address;
    }
}
