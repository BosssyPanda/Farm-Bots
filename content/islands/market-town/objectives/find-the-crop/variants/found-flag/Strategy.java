public class Strategy {
    // Return the index of the first stall that sells target,
    // or -1 if no stall sells it.
    public int foundIndex(String[] crops, String target) {
        int found = -1;
        int i = 0;
        while (found == -1 && i < crops.length) {
            if (crops[i].equals(target)) {
                found = i;
            }
            i++;
        }
        return found;
    }
}
