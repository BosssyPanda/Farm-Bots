public class Strategy {
    // Return the index of the first stall that sells target,
    // or -1 if no stall sells it.
    public int foundIndex(String[] crops, String target) {
        for (int i = 0; i < crops.length - 1; i++) {
            if (crops[i].equals(target)) {
                return i;
            }
        }
        return -1;
    }
}
