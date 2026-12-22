public class Strategy {
    // nearest returns the place of the example whose size is closest to newSize.
    // Supervised learning copies the label of that example.
    public int nearest(int[] size, int newSize) {
        int near = -1;
        for (int i = 0; i < size.length; i++) {
            //<edit>
            // Make near equal to i when near is -1.
            // Also do it when example i is closer to newSize than example near.
            //</edit>
        }
        return near;
    }
}
