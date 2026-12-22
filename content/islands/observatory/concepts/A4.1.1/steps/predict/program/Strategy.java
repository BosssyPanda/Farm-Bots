public class Strategy {
    // nearest returns the place of the example whose size is closest to newSize.
    public int nearest(int[] size, int newSize) {
        int near = 0;
        for (int i = 1; i < size.length; i++) {
            if (Math.abs(size[i] - newSize) < Math.abs(size[near] - newSize)) {
                near = i;
            }
        }
        return near;
    }

    // labelOf copies the label of the closest example. That is supervised learning.
    public int labelOf(int[] size, int[] label, int newSize) {
        return label[nearest(size, newSize)];
    }
}
