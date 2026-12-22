public class Strategy {
    // countLeases returns how many addresses are in use. taken[a] is 1 when address a is lent.
    // A DHCP server keeps this count so it knows how many addresses are left.
    public int countLeases(int[] taken) {
        int inUse = /*<edit>*/0/*</edit>*/;
        for (int a = 0; a < taken.length; a++) {
            if (taken[a] == 1) {
                inUse++;
            }
        }
        return inUse;
    }
}
