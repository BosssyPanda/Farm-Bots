public class Strategy {
    // Return the index of the first stall that sells target,
    // or -1 if no stall sells it.
    public int foundIndex(String[] crops, String target) {
        int first = -1;
        for (int i = crops.length - 1; i >= 0; i--) {
            if (target.equals(crops[i])) {
                first = i;
            }
        }
        return first;
    }
}
