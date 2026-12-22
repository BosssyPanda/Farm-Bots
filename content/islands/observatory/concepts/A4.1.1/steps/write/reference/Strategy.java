public class Strategy {
    // nearest returns the place of the example whose size is closest to newSize.
    // Supervised learning copies the label of that example.
    public int nearest(int[] size, int newSize) {
        int near = -1;
        for (int i = 0; i < size.length; i++) {
            //<edit>
            if (near == -1 || Math.abs(size[i] - newSize) < Math.abs(size[near] - newSize)) {
                near = i;
            }
            //</edit>
        }
        return near;
    }
}
