public class Strategy {
    // pickHole returns the index of the first hole that is at least size big.
    // It returns -1 when no hole is big enough.
    public int pickHole(int[] holes, int size) {
        for (int i = 0; i < holes.length; i++) {
            if (holes[i] >= size) {
                return i;
            }
        }
        return -1;
    }
}
