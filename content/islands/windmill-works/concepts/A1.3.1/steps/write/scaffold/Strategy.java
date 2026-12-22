public class Strategy {
    // usedUnits returns how many units the OS gave out. Apps are served in order.
    public int usedUnits(int[] wants, int free) {
        int left = free;
        for (int i = 0; i < wants.length; i++) {
            //<edit>
            // If wants[i] fits in left, take wants[i] away from left.
            //</edit>
        }
        return free - left;
    }
}
