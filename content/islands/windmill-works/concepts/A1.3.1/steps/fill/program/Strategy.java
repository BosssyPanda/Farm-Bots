public class Strategy {
    // spaceLeft returns the units still free after the OS served the apps in order.
    // An app is served only when its whole request fits in what is left.
    public int spaceLeft(int[] wants, int free) {
        int left = free;
        for (int i = 0; i < wants.length; i++) {
            if (wants[i] ________ left) {
                left = left - ________;
            }
        }
        return ________;
    }
}
