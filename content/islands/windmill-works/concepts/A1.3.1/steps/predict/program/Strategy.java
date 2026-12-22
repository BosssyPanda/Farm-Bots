public class Strategy {
    // countServed returns how many apps the OS gave what they asked for.
    // An app that asks for more than is left gets nothing. The next app is still tried.
    public int countServed(int[] wants, int free) {
        int left = free;
        int served = 0;
        for (int i = 0; i < wants.length; i++) {
            if (wants[i] <= left) {
                left = left - wants[i];
                served++;
            }
        }
        return served;
    }
}
