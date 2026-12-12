public class Strategy {
    // Return the index of the first stall that sells target,
    // or -1 if no stall sells it.
    public int foundIndex(String[] crops, String target) {
        int found = -1;
        for (int i = 0; i < crops.length; i++) {
            if (crops[i].equals(target)) {
                found = i;
            }
        }
        return found;
    }
}
